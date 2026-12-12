import type {CheckerInput} from "./policy.ts";
import {allows,holds,type Receipt} from "./evidence.ts";

type Rule=CheckerInput["rules"][number];
type Statement={name:string;title:string;rules:number[];values:number[];goal?:number};
const literal=(i:number)=>(i<0?"¬ ":"")+"p"+Math.abs(i);
const implication=(r:Rule)=>[...r.when,r.then].map(literal).join(" → ");
const nums=(n:number)=>Array.from({length:n},(_,i)=>i+1);
const witnesses=(w:number,ids:number[])=>ids.map(i=>holds(w,i)?i:-i);
const quote=(expr:string)=>"("+expr+")";
const assumptions=(given:number[],rules:Rule[])=>[...given.map(literal),...rules.map(implication)];
const conjunction=(terms:string[])=>terms.length?terms.map(quote).join(" ∧ "):"True";

// A constructive choice of compliant outcomes for every feasible input.
// Simplify each truth table into a formula over just the starting facts.
// Lean independently proves that the formulas satisfy the original rules.
function choices(p:CheckerInput){
  const selected=new Map<number,number>();
  const mask=2**p.facts-1;
  for(let w=0;w<2**(p.facts+p.outcomes);w++){
    if(selected.has(w&mask))continue;
    if(p.given.every(n=>holds(w,n))&&p.rules.every(r=>allows(w,r)))selected.set(w&mask,w);
  }
  function choose(worlds:number[],goal:number,i:number):string{
    if(!worlds.length||worlds.every(w=>!holds(w,goal)))return "False";
    if(worlds.every(w=>holds(w,goal)))return "True";
    if(i>p.facts)throw Error("Invalid choice");
    const yes=worlds.filter(w=>holds(w,i)),no=worlds.filter(w=>!holds(w,i));
    if(!yes.length||!no.length)return choose(worlds,goal,i+1);
    const a=choose(yes,goal,i+1),b=choose(no,goal,i+1);
    if(a===b)return a;
    if(a==="True"&&b==="False")return literal(i);
    if(a==="False"&&b==="True")return literal(-i);
    if(a==="True")return quote(literal(i)+" ∨ "+b);
    if(b==="True")return quote(literal(-i)+" ∨ "+a);
    if(a==="False")return quote(literal(-i)+" ∧ "+b);
    if(b==="False")return quote(literal(i)+" ∧ "+a);
    return quote("("+literal(i)+" ∧ "+a+") ∨ ("+literal(-i)+" ∧ "+b+")");
  }
  return nums(p.outcomes).map(i=>choose([...selected.values()],p.facts+i,1));
}

// This generator is closed over the numeric input of the native checker.
// Names, natural language, untrusted identifiers and quotes never enter Lean.
export function certificate({input:p,answer:a}:Pick<Receipt,"input"|"answer">){
  const lines=["namespace DocumentProof","set_option linter.unusedVariables false","set_option maxHeartbeats 900000"];
  const statements:Statement[]=[];
  const facts=nums(p.facts),all=nums(p.facts+p.outcomes),outcomes=all.slice(p.facts);
  const scope=p.rules.filter(r=>r.scope),duties=p.rules.filter(r=>!r.scope);
  const core=p.rules.filter(r=>a.core.includes(r.id));
  const args=(vars:number[])=>vars.length?" ("+vars.map(literal).join(" ")+" : Prop)":"";
  const premises=(values:number[],rules:Rule[])=>[
    ...values.map((n,i)=>"    (given"+(i+1)+" : "+literal(n)+")"),
    ...rules.map(r=>"    (rule"+r.id+" : "+implication(r)+")")];
  function add(name:string,title:string,body:string[],rules:Rule[],values:number[]=[],goal?:number){
    statements.push({name,title,rules:rules.map(r=>r.id),values,goal});
    lines.push("","theorem "+name+body[0],...body.slice(1),"#print axioms "+name);
  }
  function example(name:string,title:string,w:number,given:number[],rules:Rule[],goal?:number){
    const conclusion=conjunction(assumptions(goal?[...given,goal]:given,rules));
    const values=witnesses(w,all);
    add(name,title,[" :","    ∃ "+all.map(literal).join(" ")+" : Prop, "+conclusion+" := by",
      "  exact ⟨"+values.map(n=>n>0?"True":"False").join(", ")+", by decide⟩"],rules,values,goal);
  }
  function universal(name:string,title:string,given:number[],rules:Rule[],goal?:number,steps:number[]=[]){
    const script=[args(all),...premises(given,rules),"    : "+(goal?literal(goal):"False")+" := by"];
    const known=new Map(given.map((lit,i)=>[lit,"given"+(i+1)]));
    for(const id of steps){
      const r=p.rules[id-1];
      script.push("  have step"+id+" : "+literal(r.then)+" := "+
        ["rule"+id,...r.when.map(n=>known.get(n))].join(" "));
      known.set(r.then,"step"+id);
    }
    script.push(goal&&known.has(goal)?"  exact "+known.get(goal):"  grind (splits := 1024)");
    add(name,title,script,rules,given,goal);
  }
  switch(a.verdict){
    case "impossible":
      universal("impossiblePremises","The starting conditions cannot all be true",p.given,scope);
      break;
    case "conflict":{
      const context=witnesses(a.blocked[0],facts);
      const premises=[...new Set([...context,...p.given])];
      example("reachableConflict","This situation is possible before the duties are applied",a.examples[0],premises,scope);
      universal("incompatibleDuties","No decision can satisfy these duties together",premises,[...scope,...core]);
      for(const rule of core){
        const rest=[...scope,...core.filter(r=>r.id!==rule.id)];
        const w=a.examples.find(w=>rest.every(r=>allows(w,r)));
        if(w===undefined)throw Error("Missing minimality witness");
        example("withoutRule"+rule.id,"The other rules in this conflict can coexist without rule "+rule.id,w,premises,rest);
      }
      break;
    }
    case "clear":
      example("reachableCase","At least one starting situation is possible",a.examples[0],p.given,p.rules);
      add("allCasesCovered","Every allowed starting situation has a compliant outcome",
        [args(facts),...premises(p.given,scope),"    : ∃ "+outcomes.map(literal).join(" ")+" : Prop,",
          "      "+conjunction(duties.map(implication))+" := by",
          "  refine ⟨"+choices(p).join(", ")+", ?_⟩","  grind (splits := 1024)"],p.rules,p.given);
      break;
    case "yes":case "no":{
      const goal=a.verdict==="yes"?p.ask:-p.ask;
      example("possibleAnswer","The conclusion is possible under all the rules",a.examples[0],p.given,p.rules,goal);
      universal("derivedAnswer","Every compliant outcome gives this answer",p.given,core,goal,a.steps);
      break;
    }
    case "conditional":case "undetermined":{
      const fixed=a.verdict==="undetermined"?[...new Set([...p.given,...witnesses(a.examples[0],facts)])]:p.given;
      example("answerCanBeTrue","One compliant outcome answers yes",a.examples[0],fixed,p.rules,p.ask);
      example("answerCanBeFalse","Another compliant outcome answers no",a.examples[1],fixed,p.rules,-p.ask);
      for(const [i,options] of [a.forYes,a.forNo].entries()){
        for(const n of options.filter(n=>Math.abs(n)<=p.facts)){
          universal("condition"+(i?"No":"Yes")+Math.abs(n)+(n<0?"Absent":"Present"),
            "A condition sufficient for "+(i?"no":"yes"),[...p.given,n],p.rules,i?-p.ask:p.ask);
        }
      }
      break;
    }
  }
  lines.push("","end DocumentProof","");
  return {code:lines.join("\n"),statements};
}
