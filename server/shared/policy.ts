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
export const policyModel = z.strictObject({
  facts:z.array(label).max(limits.facts),
  outcomes:z.array(label).min(1).max(limits.outcomes),
  rules:z.array(clause).min(1).max(limits.rules),
  given:z.array(literal).max(limits.symbols).refine(distinct, "Conflicting or repeated starting facts."),
  ask:index,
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
