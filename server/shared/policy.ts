import { z } from "zod";

// A positive literal is a true proposition, a negative literal its negation.
// IDs start at 1. Externally determined facts precede the outcomes over
// which we check alternatives. 0 is reserved for "scan for conflicts".
export const limits = { facts: 8, outcomes: 10, symbols: 13, rules: 20, premises: 8, name: 92, quote: 600 };
const label = z.string().trim().min(1).max(limits.name).refine(s=>!/[\p{Cc}\p{Cf}]/u.test(s));
const index = z.number().int().min(-limits.symbols).max(limits.symbols);
const literal = index.refine(n=>n!==0, "Choose a statement.");
const distinct = (ns:number[])=>new Set(ns.map(Math.abs)).size===ns.length;
export const clause = z.strictObject({
  when:z.array(literal).max(limits.premises).refine(distinct, "Use each condition only once."),
  then:literal,
  // Scope describes possible circumstances or choices, never a duty.
  kind:z.enum(["scope","rule"]),
  page:z.number().int().min(1).max(1000),
  quote:z.string().trim().min(1).max(limits.quote)
});
export type Clause = z.infer<typeof clause>;
export const whole=z.number().int().min(0).max(1_000_000_000);
const measure=z.strictObject({
  label,value:whole.nullable(),cuts:z.array(z.strictObject({
    id:z.number().int().positive().max(limits.facts),
    minimum:whole.positive()
  })).min(1).max(limits.facts)
});
export type Measure=z.infer<typeof measure>;
const field=z.strictObject({label,options:z.array(z.strictObject({
  id:z.number().int().positive().max(limits.symbols),value:whole
})).min(2).max(4)});
export type Fields=z.infer<typeof field>["options"][];
const range=z.strictObject({label,cuts:z.array(z.strictObject({
  id:z.number().int().positive().max(limits.symbols),bound:whole.positive(),strict:z.boolean()
})).min(2).max(5)});
export type Ranges=z.infer<typeof range>["cuts"][];
export const thresholds=(p:{ranges?:z.infer<typeof range>[]}):Ranges|undefined=>p.ranges?.map(r=>r.cuts);
export const edge=(cut:{bound:number;strict:boolean})=>2*cut.bound+Number(cut.strict);
const role=index.refine(n=>n>=0);
const action=z.strictObject({required:role,occurs:role,allowed:role});
export type Action=z.infer<typeof action>;
// Only compliant outcomes are considered. No converse follows. A zero
// represents a distinction not made in the document or question.
export const actionOrder=(a:Action)=>[a.required,a.occurs,a.allowed].filter(Boolean);
export const assignments=(m:{fields?:z.infer<typeof field>[]}):Fields|undefined=>m.fields?.map(f=>f.options);
export type NumericCase=Omit<Measure,"label">[];
export function arithmetic(m:{measures?:Measure[]}):NumericCase|undefined{
  return m.measures?.map(({cuts,value})=>({cuts,value}));
}
export function setQuantity(m:PolicyModel,index:number,value:number|null):PolicyModel{
  const measures=m.measures!.map((x,i)=>i===index?{...x,value}:x);
  const ids=measures[index].cuts;
  const given=m.given.filter(n=>!ids.some(c=>c.id===Math.abs(n)));
  if(value!==null)for(const c of ids)given.push(value>=c.minimum?c.id:-c.id);
  return {...m,measures,given};
}
export const policyModel = z.strictObject({
  facts:z.array(label).max(limits.facts),
  outcomes:z.array(label).min(1).max(limits.outcomes),
  rules:z.array(clause).min(1).max(limits.rules),
  given:z.array(literal).max(limits.symbols).refine(distinct, "Conflicting or repeated starting facts."),
  ask:index,
  measures:z.array(measure).min(1).max(4).optional(),
  fields:z.array(field).min(1).max(3).optional(),
  ranges:z.array(range).min(1).max(3).optional(),
  actions:z.array(action).min(1).max(4).optional(),
  unresolved:z.array(z.string().trim().min(1).max(400)).max(30)
}).superRefine((value,ctx)=>{
  const names=[...value.facts,...value.outcomes].map(s=>s.replace(/\s+/g," ").normalize("NFKC").toLowerCase());
  const issue=(message:string)=>ctx.addIssue({code:"custom",message});
  if (names.length>limits.symbols) issue("Use up to "+limits.symbols+" statements in one check.");
  if(new Set(names).size!==names.length) issue("Give each statement a different name.");
  if(!value.rules.some(r=>r.kind==="rule")) issue("Add a policy rule to check.");
  const indices=[value.ask, ...value.given, ...value.rules.flatMap(r=>[...r.when,r.then])];
  if(indices.some(n=>Math.abs(n)>names.length)) issue("A rule refers to a missing statement.");
  if(value.ask && value.given.some(n=>Math.abs(n)===Math.abs(value.ask)))
    issue("Remove the answer from the starting assumptions.");
  const seen=new Set<number>();
  for(const {cuts} of value.ranges??[]){
    const external=cuts[0].id<=value.facts.length;
    for(const [i,c] of cuts.entries()){
      if((c.id<=value.facts.length)!==external||c.id>names.length||seen.has(c.id))issue("Use distinct thresholds for one quantity.");
      seen.add(c.id);
      if(i&&(edge(c)<=edge(cuts[i-1])||!value.rules.some(r=>r.kind==="scope"&&r.when.length===1&&
        r.when[0]===c.id&&r.then===cuts[i-1].id)))issue("The order of the thresholds is missing.");
    }
  }
  for(const action of value.actions??[]){
    const order=actionOrder(action);
    if(order.length<2)issue("Link at least two distinct meanings of the action.");
    for(const [i,n] of order.entries()){
      if(n<=value.facts.length||n>names.length||seen.has(n))issue("Actions must use distinct outcomes.");
      seen.add(n);
      if(i&&!value.rules.some(r=>r.kind==="scope"&&r.when.length===1&&r.when[0]===order[i-1]&&r.then===n))
        issue("The relation between duties, actions and permissions is missing.");
    }
  }
  for(const f of value.fields??[]){
    for(const [i,a] of f.options.entries()){
      if(a.id<=value.facts.length||a.id>names.length||seen.has(a.id))issue("A field must refer to distinct outcomes.");
      seen.add(a.id);
      for(const b of f.options.slice(0,i)){
        if(a.value===b.value||!value.rules.some(r=>r.kind==="scope"&&r.when.length===1&&r.when[0]===b.id&&r.then===-a.id))
          issue("The field must hold a single value.");
      }
    }
  }
  for(const m of value.measures??[]){
    for(const [i,cut] of m.cuts.entries()){
      if(cut.id>value.facts.length||seen.has(cut.id))issue("Measurements must use distinct input facts.");
      seen.add(cut.id);
      if(m.value!==null&&!value.given.includes(m.value>=cut.minimum?cut.id:-cut.id))issue("Measurement does not match the supplied value.");
      if(i===0)continue;
      const prev=m.cuts[i-1];
      if(cut.minimum<=prev.minimum||!value.rules.some(r=>r.kind==="scope"&&r.when.length===1&&r.when[0]===cut.id&&r.then===prev.id))
        issue("The order of numerical cutoffs is missing.");
    }
  }
});
export type PolicyModel = z.infer<typeof policyModel>;

export function checkerInput(input:PolicyModel) {
  const p=policyModel.parse(input);
  if(p.unresolved.length) throw Error("Resolve uncertain wording before checking the policy.");
  return {
    facts:p.facts.length, outcomes:p.outcomes.length,
    rules:p.rules.map(({when,then,kind},i)=>({id:i+1,when,then,scope:kind==="scope"})),
    given:p.given, ask:p.ask
  };
}
export type CheckerInput=ReturnType<typeof checkerInput>;

export function literalName(model:Pick<PolicyModel,"facts"|"outcomes">,value:number) {
  return [...model.facts,...model.outcomes][Math.abs(value)-1];
}

export function statement(model:Pick<PolicyModel,"facts"|"outcomes">,value:number) {
  const name=literalName(model,value);
  return value<0 ? "Not true: “"+name+"”" : name;
}
