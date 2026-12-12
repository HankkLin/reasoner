import type { CheckerInput, PolicyModel } from "./policy.ts";
import { checkerInput,policyModel } from "./policy.ts";
import { z } from "zod";

export const logicSource="9f0468d94689f369199d57224d0f4bca9e10fc5e2e243be36898c8265ab87da3";
export const logicText="b737dfe0e591016ef6d49a5fae7ddb1ceb7ce37edaa9d617bbbda32f330d61c6";
export const theorems=["choicesCover","compliantIff","conflictSound","clearSound","answerSound","stepSound"] as const;
const nat=z.number().int().nonnegative();
export const report=z.strictObject({
  verdict:z.enum(["impossible","conflict","clear","yes","no","undetermined","conditional"]),
  reachable:nat.max(256),blocked:z.array(nat).max(256),choices:nat.max(8192),
  examples:z.array(nat).max(20), core:z.array(nat).max(20),steps:z.array(nat).max(20)
});
export type Report=z.infer<typeof report>;
export type Receipt={answer:Report;source:string;modelId:string;input:CheckerInput;logic:string};

export function holds(w:number,literal:number) {
  return Boolean(w & (2**(Math.abs(literal)-1))) === (literal>0);
}
export function allows(w:number,r:CheckerInput["rules"][number]) {
  return !r.when.every(n=>holds(w,n)) || holds(w,r.then);
}

// Recheck the native evidence against the exact confirmed model. This audit
// cannot issue a verdict in the absence of the matching Lean executable.
export function matchesReport(p:CheckerInput,a:Report) {
  const id=(n:number)=>n>=1 && n<=p.rules.length;
  if(!a.core.every(id)||!a.steps.every(id)||new Set(a.core).size!==a.core.length) return false;
  const mask=2**p.facts, size=mask*2**p.outcomes;
  const groups=Array.from({length:mask},()=>({available:[] as number[],good:[] as number[]}));
  const contrary:number[]=[];
  const rules=a.core.map(i=>p.rules[i-1]);
  const goal=a.verdict==="no"? -p.ask:p.ask;
  for(let w=0;w<size;w++) {
    if(!p.given.every(n=>holds(w,n))) continue;
    if(goal && !holds(w,goal)) contrary.push(w);
    if(!p.rules.every(r=>!r.scope||allows(w,r))) continue;
    const g=groups[w%mask];
    g.available.push(w);
    if(p.rules.every(r=>allows(w,r))) g.good.push(w);
  }
  const valid=groups.filter(g=>g.available.length);
  const blocked=groups.flatMap((g,i)=>g.available.length&&!g.good.length?[i]:[]);
  if(a.reachable!==valid.length || JSON.stringify(a.blocked)!==JSON.stringify(blocked)) return false;
  const minimal=(pool:number[])=>{
    if(!rules.length || pool.some(w=>rules.every(r=>allows(w,r)))) return false;
    return rules.every(r=>pool.some(w=>rules.every(k=>r===k || allows(w,k))));
  };
  const empty=!a.core.length&&!a.steps.length;
  if(!valid.length) return a.verdict==="impossible"&&empty&&!a.choices&&!a.examples.length;
  if(blocked.length) {
    const pool=groups[blocked[0]].available;
    if(a.verdict!=="conflict"||a.choices!==pool.length||!minimal(pool)||a.steps.length||
       rules.some(r=>r.scope)||a.examples.some(w=>!pool.includes(w))) return false;
    return pool.length<=12 ? JSON.stringify(pool)===JSON.stringify(a.examples) : minimal(a.examples);
  }
  const good=valid.flatMap(g=>g.good);
  if(a.choices!==good.length||!a.examples.every(w=>good.includes(w))) return false;
  if(!p.ask) return a.verdict==="clear"&&empty&&a.examples.length===1;
  if(a.verdict==="yes"||a.verdict==="no"){
    if(a.examples.length!==1||!good.every(w=>holds(w,goal))||!minimal(contrary)) return false;
    const known=new Set(p.given);
    for(const i of a.steps){
      const r=p.rules[i-1];
      if(!a.core.includes(i)||!r.when.every(n=>known.has(n))||known.has(r.then)) return false;
      known.add(r.then);
    }
    return !a.steps.length || known.has(goal);
  }
  const [yes,no]=a.examples;
  if(!empty||a.examples.length!==2||!holds(yes,p.ask)||holds(no,p.ask))return false;
  if(a.verdict==="undetermined") return yes%mask===no%mask;
  return a.verdict==="conditional" && valid.every(g=>g.good.every(w=>holds(w,p.ask)===holds(g.good[0],p.ask)));
}

async function hashText(text:string) {
  const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");
}

export async function matchesReceipt(model:PolicyModel,receipt:Receipt) {
  try {
    const checked=checkerInput(model);
    const fingerprint=await hashText(JSON.stringify(policyModel.parse(model)));
    return receipt.modelId===fingerprint && receipt.source===logicSource && await hashText(receipt.logic)===logicText &&
      JSON.stringify(checked)===JSON.stringify(receipt.input) &&
      matchesReport(checked,report.parse(receipt.answer));
  } catch { return false; }
}
