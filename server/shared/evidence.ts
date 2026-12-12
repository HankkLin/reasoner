import type { CheckerInput, PolicyModel,NumericCase,Fields,Action,Ranges } from "./policy.ts";
import { arithmetic,assignments,checkerInput,policyModel,thresholds } from "./policy.ts";
import { z } from "zod";
import {certificate} from "./certificate.ts";

export const logicSource="b7e4ec028a655acca909ffa838cc0019409c523fda0cf8a53299aed89c78a1db";
export const logicText="0d3f98f34dc20cdffe98fc8ec2b8efd08f8e170ae0141e335d8bead55e423b7d";
export const theorems=["choicesCover","compliantIff","conflictSound","clearSound","answerSound","stepSound","sufficientSound"] as const;
const nat=z.number().int().nonnegative();
export const report=z.strictObject({
  verdict:z.enum(["impossible","conflict","clear","yes","no","undetermined","conditional"]),
  reachable:nat.max(256),blocked:z.array(nat).max(256),choices:nat.max(8192),
  examples:z.array(nat).max(20), core:z.array(nat).max(20),steps:z.array(nat).max(20),
  forYes:z.array(z.number().int()).max(26),forNo:z.array(z.number().int()).max(26)
});
export type Report=z.infer<typeof report>;
export type Receipt={answer:Report;source:string;modelId:string;input:CheckerInput;logic:string;
  numeric?:NumericCase;
  fields?:Fields;
  ranges?:Ranges;
  actions?:Action[];
  proof?:{names:string[];sha256:string}};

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
  if(a.verdict!=="conditional"&&a.verdict!=="undetermined"&&(a.forYes.length||a.forNo.length))return false;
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
  const observed=new Map<number,Set<boolean>>();
  for(const w of good){
    for(let i=1;i<=p.facts+p.outcomes;i++){
      if(i===Math.abs(p.ask))continue;
      const literal=holds(w,i)?i:-i;
      if(!observed.has(literal))observed.set(literal,new Set());
      observed.get(literal)!.add(holds(w,p.ask));
    }
  }
  const sufficient=(answer:boolean)=>Array.from(observed.entries())
    .filter(([,values])=>values.size===1&&values.has(answer))
    .map(([literal])=>literal).sort((a,b)=>Math.abs(a)-Math.abs(b)||b-a);
  if(JSON.stringify(a.forYes)!==JSON.stringify(sufficient(true))||
    JSON.stringify(a.forNo)!==JSON.stringify(sufficient(false)))return false;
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
    if(receipt.modelId!==fingerprint||receipt.source!==logicSource||await hashText(receipt.logic)!==logicText||
      JSON.stringify(checked)!==JSON.stringify(receipt.input)||!matchesReport(checked,report.parse(receipt.answer)))return false;
    if(JSON.stringify(arithmetic(model))!==JSON.stringify(receipt.numeric))return false;
    if(JSON.stringify(assignments(model))!==JSON.stringify(receipt.fields))return false;
    if(JSON.stringify(thresholds(model))!==JSON.stringify(receipt.ranges))return false;
    if(JSON.stringify(model.actions)!==JSON.stringify(receipt.actions))return false;
    if(!receipt.proof)return true;
    const {code,statements}=certificate(receipt);
    return receipt.proof.sha256===await hashText(code)&&
      JSON.stringify(receipt.proof.names)===JSON.stringify(statements.map(s=>s.name));
  } catch { return false; }
}
