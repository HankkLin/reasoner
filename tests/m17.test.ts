import {beforeAll,expect,test} from "vitest";
import {join,resolve} from "node:path";
import {randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {compileReason} from "../scripts/reason.ts";
import {checkPolicy, checkMany, reasonBinary} from "../server/reason.ts";
import {matchesReceipt} from "../server/shared/evidence.ts";
import {leanFile} from "../server/shared/leanFile.ts";
import {handle} from "../server/api.ts";
import {type CheckerInput, checkerInput, type PolicyModel} from "../server/shared/policy.ts";

const target=resolve(".preview","reason",randomUUID());
const release=process.env.CANDIDATE_ROOT && process.env.CANDIDATE_ID ?
  join(process.env.CANDIDATE_ROOT,"builds",process.env.CANDIDATE_ID) : target;
const rule=(when:number[],then:number,kind:"rule"|"scope"="rule")=>({when,then,kind,page:1,quote:"Clause"});
const school:PolicyModel={
  facts:["Final decision","Confidential reason","Consent given"],outcomes:["Notify guardian","Include reason"],
  rules:[rule([1],4),rule([4],5),rule([2,-3],-5),rule([-1],-4),rule([5],4,"scope")],
  given:[],ask:0,unresolved:[]
};
const change:PolicyModel={
  facts:["Pro before","Switch to Plus"],outcomes:["Registered before","Pro ends","Registered after","User","Chat"],
  rules:[rule([5],6),rule([1],3),rule([1,2],4),rule([3,4],5),rule([6],7)],
  given:[1,2],ask:7,unresolved:[]
};
beforeAll(async()=>{
  await mkdir(target,{recursive:true});
  if(release===target) await compileReason(release);
},90000);

test("Lean discovers a reachable three-clause conflict, isolates it and rechecks the exception",async()=>{
  const result=await checkPolicy(school,release);
  expect(result?.answer).toMatchObject({verdict:"conflict",reachable:8,blocked:[3],core:[1,2,3],
    choices:3,examples:[3,11,27]});
  const edited=structuredClone(school);
  edited.rules.splice(1,1,rule([4,-2],5),rule([4,3],5));
  expect((await checkPolicy(edited,release))?.answer).toMatchObject({verdict:"clear",reachable:8,blocked:[]});
  expect((await checkPolicy({...school,rules:[...school.rules,rule([1,2],3,"scope")]},release))?.answer)
    .toMatchObject({verdict:"clear",reachable:7});
});

test("question has a derivation, a direct negative or two distinct countermodels",async()=>{
  const answer=(await checkPolicy(change,release))?.answer;
  expect(answer).toMatchObject({verdict:"yes",core:[1,2,3,4,5],steps:[2,3,4,1,5]});
  expect((await checkPolicy({...change,ask:-7},release))?.answer.verdict).toBe("no");
  const partial={...change,rules:change.rules.filter((_,i)=>i!==3)};
  const uncertain=(await checkPolicy(partial,release))?.answer;
  expect(uncertain?.verdict).toBe("undetermined");
  expect(uncertain?.examples.map(n=>!!(n&64))).toEqual([true,false]);
  const conditional={...school,facts:["Paid"],outcomes:["Active"],ask:2,rules:[rule([1],2),rule([-1],-2)]};
  expect((await checkPolicy(conditional,release))?.answer).toMatchObject({verdict:"conditional",examples:[3,0]});
  expect((await checkPolicy({...change,rules:[...change.rules,rule([1],-2,"scope")]},release))?.answer.verdict)
    .toBe("impossible");
  expect((await checkPolicy({...change,rules:[...change.rules,rule([2],-7)]},release))?.answer.verdict)
    .toBe("conflict");
});

test("a minimal four-clause chain needs every link, including when labels and ordering change",async()=>{
  const doc={...school,facts:[],outcomes:["X","Y","Z"],rules:[rule([-2],-1),rule([],1),rule([2],3),rule([],-3)]};
  const result=await checkPolicy(doc,release);
  expect(result?.answer).toMatchObject({verdict:"conflict",core:[1,2,3,4]});
  for(let i=0;i<4;i++){
    const reduced={...doc,rules:doc.rules.filter((_,j)=>i!==j)};
    expect((await checkPolicy(reduced,release))?.answer.verdict).toBe("clear");
  }
});

test("only matching reports and source can reach a replay, and the downloaded examples run in Lean",async()=>{
  for (const model of [school,change,{...change,ask:-7},{...change,rules:change.rules.slice(1)}]){
    const receipt=(await checkPolicy(model,release))!;
    expect(await matchesReceipt(model,receipt)).toBe(true);
    expect(await matchesReceipt({...model,outcomes:model.outcomes.map(n=>n+"!")},receipt)).toBe(false);
    expect(await matchesReceipt(model,{...receipt,logic:receipt.logic+" fake"})).toBe(false);
    expect(await matchesReceipt(model,{...receipt,answer:{...receipt.answer,verdict:"clear"}})).toBe(false);
    const code=leanFile(receipt);
    expect(code).not.toContain("Clause");
    const check=execFileSync("lean",["--stdin"],{encoding:"utf8",input:code,windowsHide:true,timeout:20000});
    expect(check).not.toMatch(/error:|sorryAx|warning/);
    expect(check).toContain(receipt.answer.verdict);
  }
},90000);

test("API requires confirmation, sanitizes input and rejects a missing, changed or timed-out executable",async()=>{
  const run=(body:unknown)=>handle(new Request("http://localhost/api/reason",{
    method:"POST",body:JSON.stringify(body)
  }),{version:"test",privateDir:target,releaseDir:release});
  const request={confirmed:true,model:change};
  expect((await run(request)).status).toBe(200);
  for(const bad of [{...request,confirmed:false},{...request,code:"unknown"},{...request,model:{...change,unresolved:["missing"]}}])
    expect((await run(bad)).status).toBe(400);
  expect(await checkPolicy(change,release,1)).toBeNull();
  const bad=join(target,"corrupt");
  expect(await checkPolicy(change,bad)).toBeNull();
  await mkdir(join(bad,"proof"),{recursive:true});
  await writeFile(join(bad,"proof","reason.json"),await readFile(join(release,"proof","reason.json")));
  await writeFile(join(bad,"proof",reasonBinary),"invalid");
  expect(await checkPolicy(change,bad)).toBeNull();
});

// A separate truth-table implementation enumerates arrays of booleans rather
// than packed integers and tests implication by looking for falsifying rows.
function reference(input:CheckerInput) {
  const vectors=(size:number):boolean[][]=>size===0?[[]]:
    vectors(size-1).flatMap(row=>[[...row,false],[...row,true]]);
  const outcomes=vectors(input.outcomes);
  const answers=new Set<string>();
  for(const context of vectors(input.facts)){
    const values=new Set<boolean>();
    let reachable=false;
    for(const result of outcomes){
      const state=context.concat(result);
      const trueAt=(i:number)=>i>0?state[i-1]:!state[-i-1];
      if(input.given.some(n=>!trueAt(n))) continue;
      const broken=input.rules.filter(r=>!trueAt(r.then)&&!r.when.some(i=>!trueAt(i)));
      if(broken.some(r=>r.scope)) continue;
      reachable=true;
      if(!broken.length)values.add(input.ask===0||trueAt(input.ask));
    }
    if(!reachable)continue;
    if(!values.size)return "conflict";
    answers.add(values.size>1?"both":values.has(true)?"yes":"no");
  }
  if(!answers.size)return "impossible";
  if(!input.ask)return "clear";
  if(answers.has("both"))return "undetermined";
  return answers.size>1?"conditional":[...answers][0];
}

test("10,000 synthetic inputs agree with independent truth tables",async()=>{
  let seed=720091;
  const rnd=(n:number)=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(n*seed/2**32);};
  const counts:Record<string,number>={};
  for(let start=0;start<10000;start+=64) {
    const batch=Array.from({length:Math.min(64,10000-start)},():CheckerInput=>{
      const facts=rnd(4),outcomes=1+rnd(3),n=facts+outcomes;
      const pick=()=> (1+rnd(n))*(rnd(2)?1:-1);
      const group=()=>[...new Map(Array.from({length:rnd(4)},()=>{const l=pick();return [Math.abs(l),l]})).values()];
      const ask=rnd(3)===0?0:pick();
      return {facts,outcomes,given:group().filter(k=>Math.abs(k)!==Math.abs(ask)),ask,
        rules:Array.from({length:1+rnd(8)},(_,i)=>({when:group(),then:pick(),scope:i>0&&rnd(4)===0,id:i+1}))};
    });
    const native=await checkMany(batch,release);
    expect(native.map(a=>a.verdict)).toEqual(batch.map(reference));
    for(const result of native) counts[result.verdict]=(counts[result.verdict]??0)+1;
  }
  expect(Object.keys(counts).sort()).toEqual(["clear","conditional","conflict","impossible","no","undetermined","yes"]);
  console.log("Lean vs truth tables",counts);
},90000);

test("review the largest supported fact and action space locally",async()=>{
  const large={...school,facts:Array.from({length:8},(_,i)=>"Condition "+i),
    outcomes:Array.from({length:5},(_,i)=>"Choice "+i),rules:Array.from({length:20},(_,i)=>rule([i%8+1],9+i%5)),
    ask:13};
  const start=performance.now();
  const receipt=await checkPolicy(large,release);
  expect(receipt?.answer).toMatchObject({verdict:"undetermined",reachable:256});
  console.log("8,192 combinations",Math.round(performance.now()-start),"ms");
});
