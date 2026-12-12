import {edge,type CheckerInput} from "./policy.ts";
import {allows,holds,type Receipt} from "./evidence.ts";

type Rule=CheckerInput["rules"][number];
type Statement={name:string;title:string;rules:number[];values:number[];goal?:number};
const literal=(i:number)=>(i<0?"¬ ":"")+"p"+Math.abs(i);
const implication=(r:Rule)=>[...r.when,r.then].map(literal).join(" → ");
const nums=(n:number)=>Array.from({length:n},(_,i)=>i+1);
const witnesses=(w:number,ids:number[])=>ids.map(i=>holds(w,i)?i:-i);
const quote=(expr:string)=>"("+expr+")";
const assumptions=(given:number[],rules:Rule[])=>[...given.map(literal),...rules.map(implication)];
// Normalize closed witnesses directly. For open implications, simplify
// cyclic premises before a second bounded proof search when necessary.
const solve="  first | grind (splits := 1024) | solve | simp_all <;> grind";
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

type Trigger={kind:"yes"|"no"|"conflict";values:number[];conditional:boolean};

// Compute what follows even if the reader did not propose a yes/no answer.
// Only call this for a consistent reading. An empty set entails nothing here.
export function forcedOutcomes(p:CheckerInput){
  let candidates:number[]|undefined;
  for(let w=0;w<2**(p.facts+p.outcomes);w++){
    if(!p.given.every(n=>holds(w,n))||!p.rules.every(r=>allows(w,r)))continue;
    candidates=candidates?.filter(n=>holds(w,n))??witnesses(w,nums(p.outcomes).map(i=>i+p.facts));
    if(!candidates.length)break;
  }
  return candidates??[];
}

// Search over at most 8 independent input facts. An outcome of the policy
// cannot serve as the missing condition that would settle the question.
// This only proposes a proof. The generated implications, feasibility
// examples and witnesses for removing each premise must all pass Lean.
function smallestGroup(ids:number[],seeds:number[],opposite:number[]){
  const options=Array.from({length:2**ids.length},(_,mask)=>ids.filter((_,i)=>mask&(1<<i)))
    .sort((a,b)=>a.length-b.length);
  for(const group of options){
    const mask=group.reduce((v,id)=>v|(1<<(id-1)),0);
    const contrary=new Set(opposite.map(w=>w&mask));
    const sample=seeds.find(w=>!contrary.has(w&mask));
    if(sample===undefined)continue;
    const values=witnesses(sample,group);
    const alternatives=values.map(v=>{
      const other=opposite.find(w=>values.every(n=>n===v||holds(w,n)));
      if(other===undefined)throw Error("Missing evidence for a necessary condition");
      return other;
    });
    return {values,sample,alternatives};
  }
}

// The native checker supplies every blocked situation and the first minimal
// conflict. Search for up to two more distinct groups, including those that
// arise in that very same situation. Rule masks fit the 20-clause bound.
function otherConflicts(p:CheckerInput,a:Receipt["answer"]){
  const bit=(r:Rule)=>1<<(r.id-1);
  const mask=(group:Rule[])=>group.reduce((m,r)=>m|bit(r),0);
  const scope=p.rules.filter(r=>r.scope),duties=p.rules.filter(r=>!r.scope);
  const found=[mask(duties.filter(r=>a.core.includes(r.id)))];
  const groups:{rules:Rule[];context:number;example:number;without:number[]}[]=[];
  for(const context of a.blocked){
    const choices:{w:number;broken:number}[]=[];
    for(let w=context;w<2**(p.facts+p.outcomes);w+=2**p.facts){
      if(!p.given.every(n=>holds(w,n))||!scope.every(r=>allows(w,r)))continue;
      choices.push({w,broken:mask(duties.filter(r=>!allows(w,r)))});
    }
    if(!choices.length)throw Error("A conflict must be reachable");
    const feasible=(subset:number)=>choices.find(c=>!(c.broken&subset));
    function another(subset:number):number{
      if(feasible(subset))return 0;
      // A genuinely different minimal conflict must omit at least one
      // rule from every still-active conflict we have already proved.
      const known=found.find(group=>(group&subset)===group&&!feasible(group));
      if(known){
        for(const rule of duties)if(known&bit(rule)){
          const candidate=another(subset&~bit(rule));
          if(candidate)return candidate;
        }
        return 0;
      }
      for(const rule of duties)if(!feasible(subset&~bit(rule)))subset&=~bit(rule);
      return subset;
    }
    while(groups.length<2){
      const conflict=another(mask(duties));
      if(!conflict)break;
      found.push(conflict);
      const rules=duties.filter(r=>conflict&bit(r));
      groups.push({rules,context,example:choices[0].w,without:rules.map(r=>feasible(conflict&~bit(r))!.w)});
    }
    if(groups.length===2)break;
  }
  return groups;
}

// This generator is closed over the numeric input of the native checker.
// Names, natural language, untrusted identifiers and quotes never enter Lean.
export function certificate({input:p,answer:a,numeric,fields,actions,ranges}:Pick<Receipt,"input"|"answer"|"numeric"|"fields"|"actions"|"ranges">){
  const lines=["namespace DocumentProof","set_option linter.unusedVariables false","set_option maxHeartbeats 900000"];
  const statements:Statement[]=[];
  const triggers:Trigger[]=[];
  const additional:{values:number[];rules:number[]}[]=[];
  const comparisons:{left:number;right:number;forward:boolean;backward:boolean}[]=[];
  const facts=nums(p.facts),all=nums(p.facts+p.outcomes),outcomes=all.slice(p.facts);
  const scope=p.rules.filter(r=>r.scope);
  const inputScope=scope.filter(r=>[...r.when,r.then].every(n=>Math.abs(n)<=p.facts));
  const duties=p.rules.filter(r=>!inputScope.includes(r));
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
      "  exact ⟨"+values.map(n=>n>0?"True":"False").join(", ")+", by simp⟩"],rules,values,goal);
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
    script.push(goal&&known.has(goal)?"  exact "+known.get(goal):solve);
    add(name,title,script,rules,given,goal);
  }
  function conditions(kind:Trigger["kind"]){
    if(!facts.length||p.given.some(n=>Math.abs(n)>p.facts))return;
    const conditional=a.verdict==="conditional"||a.verdict==="undetermined";
    const conflict=kind==="conflict";
    const goal=conflict?undefined:kind==="yes"?p.ask:-p.ask;
    const known=conditional?p.given:[];
    const rules=conflict?[...scope,...core]:p.rules;
    const variables=conditional?facts.filter(id=>!known.some(n=>Math.abs(n)===id)):
      conflict?facts:p.given.map(Math.abs);
    if(!variables.length)return;
    const seeds:number[]=conditional?[]:[a.examples[0]];
    const opposite:number[]=[];
    for(let w=0;w<2**all.length;w++){
      if(!known.every(n=>holds(w,n))||!rules.every(r=>allows(w,r)))continue;
      if(!goal||!holds(w,goal))opposite.push(w);
      else if(conditional)seeds.push(w);
    }
    const found=smallestGroup(variables,seeds,opposite);
    if(!found||conditional&&found.values.length<2)return;
    const {values,sample,alternatives}=found;
    if(!conditional&&values.length===variables.length&&values.length<2)return;
    triggers.push({kind,values,conditional});
    const premises=[...known,...values];
    const prefix=conflict?"conflictWhenever":kind==="yes"?"togetherYes":"togetherNo";
    const description=!values.length?(conflict?"The conflict requires no starting condition":"No starting condition is needed for "+kind):
      conflict?"These conditions force the conflict":"These conditions are sufficient for "+kind;
    universal(prefix,description,premises,rules,goal);
    example(prefix+"Possible","The conditions can occur together",sample,premises,conflict?scope:rules,goal);
    for(const [i,w] of alternatives.entries()){
      const retained=[...known,...values.filter((_,j)=>j!==i)];
      example(prefix+"Drop"+(i+1),"Without condition "+(i+1)+", "+
        (conflict?"the conflicting rules can coexist":"the opposite answer is possible"),w,retained,rules,goal?-goal:undefined);
    }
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
      conditions("conflict");
      for(const rule of core){
        const rest=[...scope,...core.filter(r=>r.id!==rule.id)];
        const w=a.examples.find(w=>rest.every(r=>allows(w,r)));
        if(w===undefined)throw Error("Missing minimality witness");
        example("withoutRule"+rule.id,"The other rules in this conflict can coexist without rule "+rule.id,w,premises,rest);
      }
      for(const [i,group] of otherConflicts(p,a).entries()){
        const id="additionalConflict"+(i+1);
        const values=[...new Set([...witnesses(group.context,facts),...p.given])];
        const ids=group.rules.map(r=>r.id);
        additional.push({rules:ids,values});
        example(id+"Reachable","The other conflict has a possible starting situation",group.example,values,scope);
        universal(id,"Another conflict involves rules "+ids.join(", "),values,[...scope,...group.rules]);
        for(const [j,rule] of group.rules.entries()){
          example(id+"Without"+rule.id,"This group allows a decision without rule "+rule.id,
            group.without[j],values,[...scope,...group.rules.filter(r=>r!==rule)]);
        }
      }
      break;
    }
    case "clear":{
      example("reachableCase","At least one starting situation is possible",a.examples[0],p.given,p.rules);
      add("allCasesCovered","Every allowed starting situation has a compliant outcome",
        [args(facts),...premises(p.given,inputScope),"    : ∃ "+outcomes.map(literal).join(" ")+" : Prop,",
          "      "+conjunction(duties.map(implication))+" := by",
          "  refine ⟨"+choices(p).join(", ")+", ?_⟩",solve],p.rules,p.given);
      for(const goal of forcedOutcomes(p)){
        // Discard clauses that are unnecessary for this implication.
        const contrary=Array.from({length:2**all.length},(_,i)=>i)
          .filter(w=>!holds(w,goal)&&p.given.every(n=>holds(w,n)));
        let support=p.rules;
        for(const rule of p.rules){
          const rest=support.filter(r=>r!==rule);
          if(!contrary.some(w=>rest.every(r=>allows(w,r))))support=rest;
        }
        universal("consequence"+Math.abs(goal),"A consequence in every compliant outcome",p.given,support,goal);
      }
      // A common compliant choice does not imply that two rules say the
      // same thing. Compare them in isolation, under the same input scope.
      const primary=p.rules.filter(r=>!r.scope);
      const signature=(r:Rule)=>[...r.when].sort((x,y)=>x-y).join();
      const compare=(x:Rule,y:Rule)=>{
        const conditions=[...p.given,...y.when],rules=[...scope,x];
        for(let w=0;w<2**all.length;w++){
          if(!conditions.every(n=>holds(w,n))||holds(w,y.then)||!rules.every(r=>allows(w,r)))continue;
          example("rule"+x.id+"AllowsWhat"+y.id+"Forbids","A case that satisfies rule "+x.id+" but breaks rule "+y.id,
            w,[...conditions,-y.then],rules);
          return false;
        }
        universal("rule"+x.id+"Implies"+y.id,"Satisfying rule "+x.id+" also satisfies rule "+y.id,conditions,rules,y.then);
        return true;
      };
      const candidates=primary.flatMap((x,i)=>primary.slice(i+1).flatMap(y=>{
        const linked=ranges?.some(cuts=>[x.then,y.then].every(n=>cuts.some(c=>c.id===Math.abs(n))));
        const same=signature(x)===signature(y);
        if(x.then===y.then?same:!same||!x.when.length&&!linked&&primary.length!==2)return [];
        return [{x,y,priority:linked?0:x.then===y.then?1:2}];
      }));
      for(const {x,y} of candidates.sort((a,b)=>a.priority-b.priority).slice(0,2)){
        const forward=compare(x,y),backward=compare(y,x);
        comparisons.push({left:x.id,right:y.id,forward,backward});
        // The policy may leave the number of available choices unspecified.
        // Prove the consequence of an extra exclusivity assumption separately.
        // Never add the hypothesis to the actual rules or change the verdict.
        if(forward||backward||x.then<=p.facts||y.then<=p.facts||x.then===y.then||
          x.when.some(n=>Math.abs(n)>p.facts))continue;
        const conditions=[...new Set([...p.given,...x.when])];
        const together=Array.from({length:2**all.length},(_,w)=>w)
          .find(w=>conditions.every(n=>holds(w,n))&&p.rules.every(r=>allows(w,r)));
        if(together===undefined)continue;
        const suffix=x.id+"And"+y.id;
        example("jointChoice"+suffix,"These two requirements can apply and be met together",together,conditions,p.rules);
        const use=(r:Rule)=>["rule"+r.id,...r.when.map(n=>"given"+(conditions.indexOf(n)+1))].join(" ");
        add("ifExclusive"+suffix,"If only one outcome were possible, the two rules would conflict",
          [args(all),...premises(conditions,[x,y]),
            "    (onlyOne : ¬ ("+literal(x.then)+" ∧ "+literal(y.then)+")) : False := by",
            "  have first : "+literal(x.then)+" := "+use(x),
            "  have second : "+literal(y.then)+" := "+use(y),
            "  exact onlyOne ⟨first, second⟩"],[x,y],conditions);
      }
      break;
    }
    case "yes":case "no":{
      const goal=a.verdict==="yes"?p.ask:-p.ask;
      example("possibleAnswer","The conclusion is possible under all the rules",a.examples[0],p.given,p.rules,goal);
      universal("derivedAnswer","Every compliant outcome gives this answer",p.given,core,goal,a.steps);
      conditions(a.verdict);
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
      conditions("yes");conditions("no");
      break;
    }
  }
  if(numeric?.length){
    const predicates=new Map<number,string>();
    for(const [index,m] of numeric.entries()){
      const name="x"+(index+1);
      for(const c of m.cuts)predicates.set(c.id,quote(c.minimum+" ≤ "+name));
      const boundaries=m.cuts.map(c=>c.minimum);
      const intervals=boundaries.map((hi,i)=>i===0?name+" < "+hi:
        quote(boundaries[i-1]+" ≤ "+name+" ∧ "+name+" < "+hi));
      intervals.push(boundaries.at(-1)+" ≤ "+name);
      add("everyValue"+(index+1),"The intervals cover every whole-number value for measure "+(index+1),
        [" ("+name+" : Nat) :","    "+intervals.join(" ∨ ")+" := by omega"],[]);
    }
    // Specialize the proposition theorem to actual arithmetic comparisons.
    // Each numerical premise and each monotonicity link must follow by omega.
    const specialized=a.verdict==="clear"?"allCasesCovered":a.verdict==="conflict"?"incompatibleDuties":
      a.verdict==="yes"||a.verdict==="no"?"derivedAnswer":"";
    const target=statements.find(s=>s.name===specialized);
    if(target){
      const vars=a.verdict==="clear"?facts:all;
      const names=numeric.map((_,i)=>"x"+(i+1));
      const symbol=(lit:number)=>(lit<0?"¬ ":"")+(predicates.get(Math.abs(lit))??literal(Math.abs(lit)));
      const term=(r:Rule)=>[...r.when,r.then].map(symbol).join(" → ");
      const bounds:string[]=[];
      const band:string[]=[];
      for(const [i,m] of numeric.entries()){
        const x=names[i];
        const low=Math.max(0,...m.cuts.filter(c=>target.values.includes(c.id)).map(c=>c.minimum));
        const high=Math.min(Infinity,...m.cuts.filter(c=>target.values.includes(-c.id)).map(c=>c.minimum));
        if(low>=high)throw Error("Empty interval");
        if(low)bounds.push("    (lower"+i+" : "+low+" ≤ "+x+")");
        if(isFinite(high))bounds.push("    (upper"+i+" : "+x+" < "+high+")");
        band.push("measure "+(i+1)+" "+(isFinite(high)?low+"–"+(high-1):low+" or above"));
      }
      const binders=vars.filter(i=>!predicates.has(i));
      const signature=[" ("+names.join(" ")+" : Nat)"+args(binders),...bounds];
      const values=vars.map(symbol);
      for(const [i,v] of target.values.entries()){
        if(predicates.has(Math.abs(v)))values.push("(by omega)");
        else{signature.push("    (given"+i+" : "+symbol(v)+")");values.push("given"+i);}
      }
      for(const id of (a.verdict==="clear"?inputScope.map(r=>r.id):target.rules)){
        const r=p.rules[id-1];
        if(r.scope&&r.then>0&&predicates.has(r.then)&&r.when.length===1&&predicates.has(r.when[0]))
          values.push("(by intro h; omega)");
        else{signature.push("    (rule"+id+" : "+term(r)+")");values.push("rule"+id);}
      }
      const goal=a.verdict==="clear"?"∃ "+outcomes.map(literal).join(" ")+" : Prop, "+conjunction(duties.map(term)):
        target.goal?symbol(target.goal):"False";
      const label=a.verdict==="clear"?"compliantAtEveryValue":a.verdict==="conflict"?"conflictThroughoutRange":"answerThroughoutRange";
      const title=a.verdict==="clear"?"A compliant outcome exists":a.verdict==="conflict"?"The conflict holds":"The answer holds";
      add(label,title+" throughout the range for "+band.join(", "),
        [...signature,"    : "+goal+" := by","  exact "+specialized+" "+values.join(" ")],
        p.rules,target.values,target.goal);
    }
  }
  // A scope edge from a performance to a starting fact is directional.
  // It proves no obligation to act when that fact holds.
  const limits=scope.filter(r=>r.when.length===1&&r.when[0]>p.facts&&r.then>0&&r.then<=p.facts);
  for(const [i,limit] of limits.entries())
    universal("unavailableAction"+(i+1),"Without this prerequisite the action cannot be completed",
      [-limit.then],[limit],-limit.when[0]);
  if(ranges?.length){
    // Represent any nonnegative rational value as units/subdivisions.
    // Comparing the integer products preserves strict endpoints and does
    // not assume that a day or percentage can only be a whole number.
    const symbols=new Map<number,string>(),links=new Set<string>();
    const names:string[]=[],positive:string[]=[];
    for(const [j,cuts] of ranges.entries()){
      const id=j+1;
      names.push("units"+id,"subdivisions"+id);
      positive.push("    (positive"+id+" : 0 < subdivisions"+id+")");
      const term=(c:typeof cuts[number],s="")=>quote(c.bound+" * subdivisions"+s+(c.strict?" < ":" ≤ ")+"units"+s);
      for(const [i,c] of cuts.entries()){
        symbols.set(c.id,term(c,String(id)));
        if(!i)continue;
        const lower=cuts[i-1],tag=id+"_"+i;
        links.add(c.id+"/"+lower.id);
        add("orderedThreshold"+tag,"The higher threshold entails the lower one",[
          " (units subdivisions : Nat) (positive : 0 < subdivisions)",
          "    (higher : "+term(c)+") : "+term(lower)+" := by omega"],[],[c.id],lower.id);
        add("separatingValue"+tag,"A value of "+edge(lower)/2+" distinguishes the two thresholds",[
          " : ∃ units subdivisions : Nat, 0 < subdivisions ∧ "+term(lower)+" ∧ ¬ "+term(c)+" := by",
          "  exact ⟨"+edge(lower)+", 2, by decide⟩"],[]);
      }
      // Every Boolean choice allowed by the ordering must represent
      // a realizable quantity. Supply an exact rational for each interval.
      const realized=cuts.map(c=>literal(c.id)+" ↔ "+term(c));
      const choose=[...cuts].reverse().flatMap(c=>[
        "  by_cases hit"+c.id+" : "+literal(c.id),
        "  · exact ⟨"+edge(c)+", 2, by simp_all⟩"
      ]);
      add("allIntervals"+id,"Every allowed threshold combination has an actual value",[
        args(cuts.map(c=>c.id)),...cuts.slice(1).map((c,i)=>
          "    (ordered"+i+" : "+literal(c.id)+" → "+literal(cuts[i].id)+")"),
        "    : ∃ units subdivisions : Nat, 0 < subdivisions ∧ "+conjunction(realized)+" := by",
        ...choose,"  exact ⟨0, 2, by simp_all⟩"],[]);
    }
    const target=statements.find(s=>s.name==="incompatibleDuties");
    if(target){
      const symbol=(n:number)=>(n<0?"¬ ":"")+(symbols.get(Math.abs(n))??literal(Math.abs(n)));
      const signature=[" ("+names.join(" ")+" : Nat)"+args(all.filter(n=>!symbols.has(n))),...positive];
      const values=all.map(symbol);
      for(const [i,n] of target.values.entries()){
        signature.push("    (start"+i+" : "+symbol(n)+")");values.push("start"+i);
      }
      for(const id of target.rules){
        const r=p.rules[id-1];
        if(r.scope&&r.when.length===1&&links.has(r.when[0]+"/"+r.then))values.push("(by intro h; omega)");
        else{signature.push("    (rule"+id+" : "+[...r.when,r.then].map(symbol).join(" → ")+")");values.push("rule"+id);}
      }
      add("noCommonAmount","No amount satisfies the conflicting duties in this case",
        [...signature,"    : False := by","  exact incompatibleDuties "+values.join(" ")],core,target.values);
    }
  }
  if(fields?.length){
    const mapping=new Map<number,string>();
    for(const [i,options] of fields.entries()){
      const x="x"+(i+1);
      const exclusions:string[]=[];
      for(const [j,{id,value}] of options.entries()){
        mapping.set(id,quote(x+" = "+value));
        for(const other of options.slice(0,j))
          exclusions.push("¬ ("+x+" = "+value+" ∧ "+x+" = "+other.value+")");
      }
      add("distinctValues"+(i+1),"A single entry cannot hold two different values at once",
        [" ("+x+" : Nat) : "+conjunction(exclusions)+" := by omega"],[]);
    }
    const target=statements.find(s=>s.name==="incompatibleDuties");
    if(target&&core.some(r=>mapping.has(r.then))){
      const symbol=(lit:number)=>(lit<0?"¬ ":"")+(mapping.get(Math.abs(lit))??literal(Math.abs(lit)));
      const term=(r:Rule)=>[...r.when,r.then].map(symbol).join(" → ");
      const signature=[" ("+fields.map((_,i)=>"x"+(i+1)).join(" ")+" : Nat)"+args(all.filter(i=>!mapping.has(i)))];
      signature.push(...premises(target.values,[]));
      const values=[...all.map(symbol),...target.values.map((_,i)=>"given"+(i+1))];
      for(const id of target.rules){
        const r=p.rules[id-1];
        if(r.scope&&mapping.has(-r.then)&&r.when.length===1&&mapping.has(r.when[0]))
          values.push("(by intro h; omega)");
        else{signature.push("    (rule"+id+" : "+term(r)+")");values.push("rule"+id);}
      }
      add("noSingleValue","No single whole-number entry meets both requirements",
        [...signature,"    : False := by","  exact incompatibleDuties "+values.join(" ")],core,target.values);
    }
  }
  // A compliant example from a different context would be misleading
  // when we are showing a particular blocked situation.
  const relevant=a.verdict==="conflict"||a.verdict==="impossible"?[]:actions??[];
  for(const [i,{required,occurs,allowed}] of relevant.entries()){
    const possible=(name:string,title:string,first:number,second:number)=>{
      if(!first||!second)return;
      const given=[...new Set([...p.given,first,second])];
      // Prefer a witness in which the cited clauses apply together over
      // an arbitrary world in which the action is left unconstrained.
      const support=[first,second].map(n=>p.rules.filter(r=>!r.scope&&r.then===n));
      let best:number|undefined,score=-1;
      for(let w=0;w<2**all.length;w++){
        if(!given.every(n=>holds(w,n))||!p.rules.every(r=>allows(w,r)))continue;
        const hits=support.filter(group=>group.some(r=>r.when.every(n=>holds(w,n)))).length;
        if(hits>score){best=w;score=hits;}
        if(score===2)break;
      }
      if(best!==undefined)example(name+(i+1),title,best,given,p.rules);
    };
    possible("voluntaryAction","An action can happen without being required",occurs,-required);
    possible("unusedPermission","A permitted action can be left undone",allowed,-occurs);
    if(!occurs)possible("optionalAction","An action can be allowed without being required",allowed,-required);
  }
  lines.push("","end DocumentProof","");
  return {code:lines.join("\n"),statements,comparisons,triggers,additional};
}
