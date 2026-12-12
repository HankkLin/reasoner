import {z} from "zod";
import {limits,policyModel,whole,edge,actionOrder,type PolicyModel,type Clause} from "./policy.ts";

export const payloadLimit=8*1024*1024;
const literalName=z.string().regex(/^!?[A-Za-z][A-Za-z0-9_]{0,39}$/);
const term=z.strictObject({id:z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,39}$/),label:z.string().trim().min(1).max(limits.name)});
const pageNo=z.number().int().min(1).max(1000);
const note=z.string().trim().min(1).max(400);
export const proposalSchema=z.strictObject({
  task:z.enum(["decision","criteria","scan","explain"]).optional(),
  facts:z.array(term).max(limits.facts),
  outcomes:z.array(term).max(limits.outcomes),
  rules:z.array(z.strictObject({
    when:z.array(literalName).max(limits.premises),
    then:literalName,kind:z.enum(["rule","scope"]),
    page:pageNo,quote:z.string().trim().min(1).max(limits.quote)
  })).max(limits.rules),
  given:z.array(literalName).max(limits.symbols),
  ask:z.string().max(41),
  measures:z.array(z.strictObject({label:z.string().trim().min(1).max(limits.name),value:whole.nullable(),
    cuts:z.array(z.strictObject({id:z.string(),minimum:whole.positive()})).min(1).max(8)})).max(4).optional(),
  fields:z.array(z.strictObject({label:z.string().trim().min(1).max(limits.name),
    options:z.array(z.strictObject({id:z.string(),value:whole})).min(2).max(4)})).max(3).optional(),
  ranges:z.array(z.strictObject({label:z.string().trim().min(1).max(limits.name),
    cuts:z.array(z.strictObject({id:z.string(),bound:whole.positive(),strict:z.boolean()})).min(2).max(5)})).max(3).optional(),
  feasibility:z.array(z.strictObject({possible:literalName,action:literalName})).max(4).optional(),
  actions:z.array(z.strictObject({required:z.string(),occurs:z.string(),allowed:z.string()})).max(4).optional(),
  assumptions:z.array(note).max(12),unresolved:z.array(note).max(30)
});
export const selection=z.strictObject({
  pages:z.array(z.strictObject({page:pageNo,text:z.string().min(1).max(payloadLimit)})).min(1).max(500),
  question:z.string().trim().max(800)
}).refine(p=>p.pages.every(page=>page.text.trim())&&
  new Set(p.pages.map(r=>r.page)).size===p.pages.length &&
  new TextEncoder().encode(JSON.stringify(p)).length<=payloadLimit,"Select a smaller, nonempty set of pages.");
export type Selection=z.infer<typeof selection>;

export function quoteIn(text:string,quote:string) {
  if(text.includes(quote))return quote;
  // Whitespace can change between PDF runs. Require the actual words and
  // punctuation to occur contiguously and restore the original spacing.
  const pattern=quote.trim().split(/\s+/).map(s=>s.replace(/[.*+?^{}$()|[\]\\]/g,"\\$&")).join("\\s+");
  return new RegExp(pattern,"u").exec(text)?.[0];
}

// Recognize a spelled-out number only to check a claimed source value.
// The reader still supplies the quantity, direction, units and time.
function spellsNumber(text:string,n:number){
  if(n<0||n>99)return false;
  const units="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
  const tens="zero ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
  const words=text.toLowerCase().match(/[a-z]+/g)??[];
  for(let i=0;i<words.length;i++){
    const start=i;
    let value=units.indexOf(words[i]);
    const t=tens.indexOf(words[i]);
    if(t>=2){
      value=t*10;
      const last=units.indexOf(words[i+1]);
      if(last>0&&last<=9){value+=last;i++;}
    }
    const before=words[start-1]==="and"?words[start-2]:words[start-1];
    const multiple=["hundred","thousand","million","billion","point"];
    if(value===n&&!multiple.includes(words[i+1])&&!multiple.includes(before))return true;
  }
  return false;
}

export function readProposal(input:Selection,value:unknown) {
  const p=proposalSchema.parse(value);
  const terms=[...p.facts,...p.outcomes];
  const lookup=new Map(terms.map((v,i)=>[v.id,i+1]));
  if(lookup.size!==terms.length) throw Error("Duplicate statement IDs");
  const number=(key:string)=>{
    const id=lookup.get(key.replace(/^!/,""));
    if(!id)throw Error("Unbound name");
    return key.startsWith("!")?-id:id;
  };
  if(!input.question&&(p.ask||p.given.length)) throw Error("A scan cannot assume the case to find.");
  if(p.task==="scan"&&(p.ask||p.given.length))throw Error("A scan cannot contain a claim.");
  if(p.task==="explain"&&(!input.question||p.ask))throw Error("Expected a question about consequences");
  if(p.task&&p.task!=="scan"&&p.task!=="explain"&&(!input.question||!p.ask))throw Error("Missing claim");
  if(p.task!=="explain"&&!p.ask&&p.given.length)throw Error("Unscoped assumptions");
  const rules:Clause[]=p.rules.map(r=>{
    const page=input.pages.find(s=>s.page===r.page);
    const quote=page&&quoteIn(page.text,r.quote);
    if(!quote)throw Error("Missing source quote");
    return {page:r.page,quote,kind:r.kind,when:r.when.map(number),then:number(r.then)};
  });
  const given=p.given.map(number);
  const numbersIn=(text:string)=>new Set((text.replace(/(\d),(?=\d{3}\b)/g,"$1").match(/\d+(?:\.\d+)?/g)??[]).map(Number));
  const mentions=(text:string,n:number)=>numbersIn(text).has(n)||spellsNumber(text,n);
  const measures=p.measures?.map(({label,value,cuts})=>{
    if(value!==null&&!mentions(input.question,value))throw Error("Missing user measurement");
    const ordered=cuts.map(({id,minimum})=>{
      const lit=number(id);
      if(lit<1||lit>p.facts.length)throw Error("Measurement must be an external condition");
      const source=rules.find(r=>{
        if(r.kind!=="rule"||!r.when.some(n=>Math.abs(n)===lit))return false;
        // For whole units, "over three" becomes "at least four".
        return mentions(r.quote,minimum)||mentions(r.quote,minimum-1);
      });
      if(!source)throw Error("Threshold lacks a cited bound");
      const sign=value!==null&&value>=minimum?lit:-lit;
      if(value!==null&&!given.includes(sign))given.push(sign);
      return {id:lit,minimum,source};
    }).sort((a,b)=>a.minimum-b.minimum);
    for(let i=1;i<ordered.length;i++){
      const cut=ordered[i],prev=ordered[i-1];
      if(cut.minimum===prev.minimum)throw Error("Duplicate cutoff");
      // Only an order relation derived here can constrain two thresholds.
      if(p.rules.some(r=>r.kind==="scope"&&r.when.some(n=>ordered.some(t=>Math.abs(number(n))===t.id))&&
        ordered.some(t=>Math.abs(number(r.then))===t.id)))throw Error("Duplicate or conflicting measurement scope");
      rules.push({page:cut.source.page,quote:cut.source.quote,kind:"scope",when:[cut.id],then:prev.id});
    }
    return {label,value,cuts:ordered.map(({id,minimum})=>({id,minimum}))};
  });
  const fields=p.fields?.map(({label,options})=>{
    const list=options.map(({id,value})=>({id:number(id),value}));
    for(const [i,option] of list.entries()){
      const source=rules.find(r=>r.kind==="rule"&&r.then===option.id&&mentions(r.quote,option.value));
      if(!source||option.id<=p.facts.length)throw Error("Exact assignment lacks a cited value");
      for(const other of list.slice(0,i))rules.push({
        page:source.page,quote:source.quote,kind:"scope",when:[other.id],then:-option.id});
    }
    return {label,options:list};
  });
  const ranges=p.ranges?.map(({label,cuts})=>{
    const ordered=cuts.map(c=>({...c,id:number(c.id)})).sort((a,b)=>edge(a)-edge(b));
    for(const [i,c] of ordered.entries()){
      const ref=rules.find(r=>r.kind==="rule"&&(c.id<=p.facts.length?r.when.some(n=>Math.abs(n)===c.id):Math.abs(r.then)===c.id)&&
        mentions(r.quote,c.bound));
      if(!ref)throw Error("A numeric limit is missing from the source.");
      if(i)rules.push({kind:"scope",when:[c.id],then:ordered[i-1].id,quote:ref.quote,page:ref.page});
    }
    return {label,cuts:ordered};
  });
  const actions=p.actions?.map(a=>{
    const id=(name:string)=>name?number(name):0;
    const action={required:id(a.required),occurs:id(a.occurs),allowed:id(a.allowed)};
    const order=actionOrder(action);
    const find=(n:number)=>rules.find(r=>r.kind==="rule"&&Math.abs(r.then)===n);
    const cited=order.map(find).find(Boolean);
    if(!cited)throw Error("No cited action");
    for(let i=1;i<order.length;i++){
      const source=find(order[i-1])??find(order[i])??cited;
      rules.push({page:source.page,quote:source.quote,kind:"scope",when:[order[i-1]],then:order[i]});
    }
    return action;
  });
  // An unavailable action removes that choice, never the situation itself.
  // Only link an action to its own cited feasibility condition. Do not turn
  // a mere permission or an ordinary eligibility test into a physical limit.
  const constraints=new Set<string>();
  for(const pair of p.feasibility??[]){
    const possible=number(pair.possible),action=number(pair.action);
    const key=possible+"/"+action;
    const evidence=rules.find(r=>r.kind==="rule"&&r.when.includes(possible)&&r.then===action);
    if(!evidence||possible<1||possible>p.facts.length||action<=p.facts.length||
      actions?.some(a=>a.allowed===action)||constraints.has(key))
      throw Error("An action needs its own cited feasibility condition");
    constraints.add(key);
    rules.push({kind:"scope",when:[action],then:possible,page:evidence.page,quote:evidence.quote});
  }
  const model:PolicyModel=policyModel.parse({facts:p.facts.map(x=>x.label),outcomes:p.outcomes.map(x=>x.label),
    given,ask:p.ask?number(literalName.parse(p.ask)):0,rules,unresolved:p.unresolved,
    ...(fields?.length?{fields}:{}),...(measures?.length?{measures}:{}),...(ranges?.length?{ranges}:{}),
    ...(actions?.length?{actions}:{})});
  const uncited=input.pages.filter(page=>!rules.some(r=>page.page===r.page)).map(p=>p.page);
  return {model,assumptions:p.assumptions,uncited,task:p.task??(model.ask?"decision" as const:"scan" as const)};
}
