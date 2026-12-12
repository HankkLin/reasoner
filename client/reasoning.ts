import {literalName,type PolicyModel} from "../server/shared/policy.ts";
import {holds,allows,type Receipt} from "../server/shared/evidence.ts";
import {certificate} from "../server/shared/certificate.ts";
import {quantityReasoning} from "./quantityReasoning.ts";

type Step={
  kind:"fact"|"rule"|"deduction"|"case"|"comparison"|"exception"|"conflict"|"gap";
  title:string;body:string;ids:number[];calculation?:string[];
};
export type Argument={
  steps:Step[];conclusion:string;
  choices?:{action:string;ids:number[]}[];
  observations?:string[][];
};

const sentence=(s:string)=>/[.!?]$/.test(s)?s:s+".";
const lower=(s:string)=>/^(A|An|The|This|That|Your|You|Send|Include|Do|Consent|Registration|Renewal|Every|No|At|Written|Prior)\b/.test(s)?s[0].toLowerCase()+s.slice(1):s;
const approvalLabel=/^You have (?:written |prior )?approval$/i;

// Negate only simple, unambiguous labels. In particular, a negated obligation
// is not a prohibition. Leave unfamiliar labels and their timing intact.
export function phrase(m:PolicyModel,n:number){
  const label=literalName(m,n).replace(/\.$/,"");
  if(n>0)return label.replace(/^I (have|move|keep|change) /,"You $1 ");
  if(approvalLabel.test(label))return label.replace(/have/i,"do not have");
  if(/^Your guest would stay (\w+) (consecutive )?nights?( in a row)?$/i.test(label))return label.replace(/would/i,"would not");
  if(/^I (have|move|keep|change) /.test(label))return label.replace(/^I /,"You do not ");
  if(/^(?:Send|Include) /.test(label))return "Do not "+lower(label);
  if(/^[\w -]+ (is|was|are|were) (allowed|permitted|given|active|open|on hold|final|confidential|available|pending)$/i.test(label)
    &&!/\b(no|not|every|all|any|never|only|if|unless|or|and)\b/i.test(label)){
    return label.replace(/ (is|was|are|were) /i," $1 not ");
  }
  return "“"+label+"” is false";
}
function statements(m:PolicyModel,values:number[]){
  if(values.length===2&&values.every(n=>n>0&&/^I (have|move|keep|change) /.test(literalName(m,n)))){
    return sentence(phrase(m,values[0])+" and "+phrase(m,values[1]).slice(4));
  }
  return values.map(n=>sentence(phrase(m,n))).join(" ");
}
function implication(m:PolicyModel,id:number,established=false){
  const {when,then}=m.rules[id-1];
  const result=phrase(m,then);
  if(!when.length)return sentence(result);
  const premise=when.map(n=>{
    const label=phrase(m,n);
    return (/^(?:Do not )?(?:Send|Include|send|include) /.test(label)?"you ":"")+lower(label);
  }).join(" and ");
  if(established&&when.length===1&&/^You keep /.test(result)){
    return sentence(result+" because "+premise);
  }
  return sentence((established?"Because ":"If ")+premise+", "+(established?"":"then ")+lower(result));
}
function situation(m:PolicyModel,w:number){
  return m.facts.map((_,i)=>holds(w,i+1)?i+1:-(i+1));
}

function action(m:PolicyModel,w:number){
  const outcomes=m.outcomes.map((_,i)=>i+1+m.facts.length);
  const [first,second]=outcomes;
  // "Send X" / "Include Y" can be read together if the modeled scope
  // excludes including Y on its own. Otherwise name both choices explicitly.
  if(outcomes.length===2&&/^Send /.test(m.outcomes[0])&&/^Include /.test(m.outcomes[1])&&
    m.rules.some(r=>r.kind==="scope"&&r.when.length===1&&r.when[0]===second&&r.then===first)){
    if(!holds(w,first))return "Send nothing";
    return phrase(m,first)+(holds(w,second)?" and "+lower(phrase(m,second)):" without "+m.outcomes[1].slice(8));
  }
  return statements(m,outcomes.map(n=>holds(w,n)?n:-n));
}

function ruleStep(m:PolicyModel,id:number):Step{
  const r=m.rules[id-1];
  return {kind:"rule",title:r.kind==="scope"?"Which cases count":"When this applies",body:implication(m,id),ids:[id]};
}

// Only the checked forward trace licenses a sequence of deductions. Group
// adjacent conclusions from the same passage without losing their premises.
function deductions(m:PolicyModel,ids:number[]):Step[]{
  const groups:number[][]=[];
  for(const id of ids){
    const previous=groups.at(-1),rule=m.rules[id-1];
    const last=previous&&m.rules[previous[0]-1];
    if(previous&&last&&last.page===rule.page&&last.quote===rule.quote)previous.push(id);
    else groups.push([id]);
  }
  return groups.map(group=>{
    const last=m.rules[group.at(-1)!-1];
    const title=phrase(m,last.then);
    // The same rule may establish a starting state and a later change.
    // Use both results and retain explicit before/after qualifiers.
    const first=m.rules[group[0]-1];
    const shared=group.length===2&&first.when.length&&first.when.every(n=>last.when.includes(n));
    const body=shared?statements(m,[first.then])+" "+implication(m,group[1],true):
      group.map(id=>implication(m,id,true)).join(" ");
    // Preserve the distinction between a state before and after an event.
    if(group.length===1&&last.when.length===2&&last.then>0&&last.when.every(n=>n>0)){
      const state=title.match(/^(.+) stays (active|open|available)$/);
      const prior=state&&last.when.find(n=>phrase(m,n)===state[1]+" starts "+state[2]);
      const event=last.when.find(n=>n!==prior);
      if(state&&prior&&event&&/ ends$/.test(phrase(m,event)))return {kind:"deduction",ids:[group[0]],title,
        body:sentence("The rule keeps the existing "+lower(state[1])+" "+state[2]+" when "+phrase(m,event))};
    }
    return {kind:"deduction",title,ids:[group[0]],body};
  });
}

// A rule can matter even if it never fires in the successful example. Keep
// the rules needed to exclude the opposite result for these exact facts.
function caseSupport({input}:Receipt,w:number,goal:number){
  const stride=2**input.facts;
  const opposite=Array.from({length:2**input.outcomes},(_,i)=>w%stride+i*stride).filter(x=>!holds(x,goal));
  let support=input.rules;
  for(const r of input.rules){
    const rest=support.filter(other=>other!==r);
    if(!opposite.some(x=>rest.every(rule=>allows(x,rule))))support=rest;
  }
  return support.map(r=>r.id);
}

function openQuestion(m:PolicyModel,receipt:Receipt,steps:Step[]):Argument{
  const {answer:a,proof}=receipt;
  const conditional=a.verdict==="conditional";
  const observations=[a.forYes,a.forNo].map(values=>values
    .filter(n=>!proof||Math.abs(n)<=m.facts.length).map(n=>phrase(m,n)));
  const ids=m.rules.map((_,i)=>i+1);
  const [yes,no]=a.examples;
  // The two witnesses agree on every starting fact for an unresolved result.
  // For a conditional verdict, each complete set of starting facts fixes the
  // result. Show each as a separate case, without implying a converse.
  if(conditional){
    [yes,no].forEach((w,i)=>{
      const values=situation(m,w).filter(n=>!m.given.includes(n));
      const approval=values.length===1&&approvalLabel.test(literalName(m,values[0]));
      const title=approval?(values[0]>0?"With ":"Without ")+literalName(m,values[0]).slice(9):i?"A case where the answer is no":"A case where the answer is yes";
      const goal=i?-m.ask:m.ask;
      const support=caseSupport(receipt,w,goal);
      const why=support.length>1?support.map(id=>implication(m,id)).join(" ")+" ":"";
      steps.push({kind:"case",title,body:(approval?"":statements(m,values)+" ")+why+sentence(phrase(m,goal)),ids:support});
    });
    return {steps,observations,conclusion:"The answer depends on the starting conditions."};
  }

  const known=ids.filter(id=>m.rules[id-1].when.every(n=>m.given.includes(n)));
  steps.push(...deductions(m,known));
  for(const id of ids)if(!known.includes(id))steps.push(ruleStep(m,id));

  // A sufficient, unestablished premise can explain a missing link. Avoid
  // claiming that it is the only way the answer could be settled.
  const link=[...a.forYes,...a.forNo].find(n=>m.rules.some(r=>r.when.includes(n)));
  const witness=situation(m,yes).filter(n=>!m.given.includes(n));
  const required=witness.find(n=>n>0&&a.forNo.includes(-n)&&approvalLabel.test(literalName(m,n)));
  const detail=required?"Approval is required, but it does not guarantee a yes. Even with approval, both outcomes are possible.":
    (link!==undefined?"The rules do not establish whether "+lower(phrase(m,link))+". ":"")+
    (witness.length?"Consider this case. "+statements(m,witness)+" ":"")+
    "The same starting facts allow both outcomes. We cannot tell whether "+lower(phrase(m,Math.abs(m.ask)))+".";
  steps.push({kind:"gap",title:"What’s missing?",ids:required?ids.filter(id=>m.rules[id-1].when.includes(-required)):[],body:detail});
  return {steps,observations,conclusion:"The rules leave the answer open."};
}

// After a repair, keep the original situation if it remains in scope. Test
// each possible response against every checked rule, including scope rules.
function repairedCase(m:PolicyModel,receipt:Receipt,previous?:{model:PolicyModel;receipt:Receipt}){
  if(previous?.receipt.answer.verdict!=="conflict"||receipt.answer.verdict!=="clear"||
    JSON.stringify(m.facts)!==JSON.stringify(previous.model.facts)||JSON.stringify(m.outcomes)!==JSON.stringify(previous.model.outcomes))return;
  for(let i=0;i<2**m.outcomes.length;i++){
    const w=previous.receipt.answer.blocked[0]+i*2**m.facts.length;
    if(receipt.input.given.every(n=>holds(w,n))&&receipt.input.rules.every(r=>allows(w,r)))return w;
  }
}

export function reasoning(m:PolicyModel,receipt:Receipt,previous?:{model:PolicyModel;receipt:Receipt}):Argument{
  const quantity=quantityReasoning(m,receipt);
  if(quantity)return quantity;
  const {answer:a}=receipt;
  const steps:Step[]=[];
  const conflict=a.verdict==="conflict";
  const repair=repairedCase(m,receipt,previous);
  const example=conflict?a.blocked[0]:repair;
  const start=example!==undefined?situation(m,example):m.given;
  if(start.length)steps.push({kind:"fact",title:example!==undefined?"The situation":"Your starting situation",body:statements(m,start),ids:[]});

  if(conflict){
    for(const id of a.core){
      const r=m.rules[id-1];
      steps.push({kind:"conflict",title:phrase(m,r.then),body:implication(m,id),ids:[id]});
    }
    if(receipt.proof)for(const group of certificate(receipt).additional){
      steps.push({kind:"conflict",title:"Another conflict",body:statements(m,group.values)+" "+
        group.rules.map(id=>implication(m,id)).join(" "),ids:group.rules});
    }
    return {steps,conclusion:"These requirements conflict. Every available response breaks at least one of them.",
      choices:a.examples.map(w=>({action:action(m,w),ids:a.core.filter(id=>!allows(w,receipt.input.rules[id-1]))}))};
  }
  if(a.verdict==="impossible"){
    m.rules.forEach((r,i)=>{if(r.kind==="scope")steps.push(ruleStep(m,i+1));});
    steps.push({kind:"gap",title:"No matching situation",body:"The assumptions and the limits on available choices cannot all hold together.",ids:[]});
    return {steps,conclusion:"Review the starting assumptions before deciding."};
  }
  if(a.verdict==="conditional"||a.verdict==="undetermined")return openQuestion(m,receipt,steps);
  if(a.verdict==="clear"){
    if(repair!==undefined){
      m.rules.forEach((r,i)=>{
        if(r.kind==="scope")return;
        if(!r.when.every(n=>holds(repair,n))){
          if(previous?.model.rules.some(old=>old.quote===r.quote))return;
          const unmet=r.when.filter(n=>!holds(repair,n)).map(n=>-n);
          steps.push({kind:"exception",title:"Why the requirement does not apply",
            body:implication(m,i+1)+" Here, "+lower(statements(m,unmet)),ids:[i+1]});
        }else steps.push({kind:"rule",title:phrase(m,r.then),body:implication(m,i+1),ids:[i+1]});
      });
      steps.push({kind:"case",title:"A response that now works",body:sentence(action(m,repair)),ids:[]});
      return {steps,conclusion:"This response meets every requirement. The other situations checked also have a compliant response."};
    }
    m.rules.forEach((r,i)=>{if(r.kind!=="scope")steps.push(ruleStep(m,i+1));});
    const forced=receipt.proof?certificate(receipt).statements.filter(s=>s.name.startsWith("consequence")):[];
    for(const {goal,rules} of forced)if(goal)steps.push({kind:"deduction",title:"In every compliant outcome",body:sentence(phrase(m,goal)),ids:rules});
    if(!forced.length)steps.push({kind:"case",title:"One example that works",ids:[],
      body:[statements(m,situation(m,a.examples[0])),action(m,a.examples[0])].join(" ")});
    return {steps,conclusion:"Every situation checked has at least one way to follow all the rules."};
  }

  const goal=a.verdict==="yes"?m.ask:-m.ask;
  if(a.steps.length)steps.push(...deductions(m,a.steps));
  else {
    // A minimal supporting set is unordered. A pair of opposite conditions
    // covers both cases. Other proofs may use elimination or scope rules.
    const pair=a.core.map(id=>m.rules[id-1]);
    const split=pair.length===2&&pair.every(r=>r.when.length===1&&r.then===goal)&&pair[0].when[0]===-pair[1].when[0];
    a.core.forEach((id,i)=>steps.push(split?{kind:"case",title:"Case "+(i+1),body:implication(m,id),ids:[id]}:ruleStep(m,id)));
    if(!split)steps.push({kind:"comparison",title:"Test the opposite",body:"Suppose “"+phrase(m,-goal)+"”. Every such case breaks at least one of the rules above.",ids:[]});
  }
  return {steps,conclusion:sentence(phrase(m,goal))};
}
