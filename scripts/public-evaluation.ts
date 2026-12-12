// Live, opt-in browser evaluation. Never invoked by builds, tests or releases.
// Read only the frozen public benchmark files in the isolated workspace.
import {chromium,type Browser} from "@playwright/test";
import {execFileSync} from "node:child_process";
import {existsSync,mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import assert from "node:assert/strict";
import {hash,inputs,panels,sampleSeed,type Case} from "./independent.ts";
import {matchesReceipt} from "../server/shared/evidence.ts";
import {type DocumentAnswer,verdicts} from "../server/shared/documentAnswer.ts";
import {release} from "./release.ts";

const [mode,group,revision,...extra]=process.argv.slice(2);
const groups=["A","B","C","D"];
if(extra.length||!["freeze","live-public","score"].includes(mode)||!groups.includes(group)||!/^[a-f0-9]{40}$/.test(revision)||process.env.VITEST)
  throw Error("Usage: node scripts/public-evaluation.ts freeze|live-public|score A|B|C|D <committed revision>");
const folder=resolve("private/preflight-1211/independent");
const dir=join(folder,"panel-"+group);
const url="http://127.0.0.1:4183/v/"+revision+"/";
const batch=()=>panels(folder)[groups.indexOf(group)];
const save=(name:string,value:unknown)=>writeFileSync(join(dir,name+".json"),JSON.stringify(value,null,2),{flag:"wx"});
const read=(name:string)=>JSON.parse(readFileSync(join(dir,name+".json"),"utf8"));
const key=(n:number)=>"case-"+String(n+1).padStart(2,"0");
const artifact=release(".preview",revision);
const actual=(names:string[])=>hash(names.map(name=>hash(readFileSync(join(artifact,"server",name)))).join("|"));
const provider=()=>actual(["translate.ts","passages.ts","focus.ts","analysisProvider.ts","analyzeDocument.ts","shared/translation.ts","shared/policy.ts","shared/certificate.ts","reason.ts","certify.ts"]);
const signature=(entries:ReturnType<typeof inputs>[])=>({revision,group,sampleSeed,provider:provider(),hash:hash(JSON.stringify(entries)),count:entries.length});
const sent=(entry:ReturnType<typeof inputs>)=>entry.source.trim().replace(/\r\n/g,"\n");
type RecordCheck={status?:number;ms?:number;body?:DocumentAnswer&{error?:string};display?:string;failure?:string;checked?:boolean};
async function check(browser:Browser,entry:ReturnType<typeof inputs>,n:number){
  const id=key(n);
  if(existsSync(join(dir,id+".json")))return;
  // Reserve before the click. A crash never silently resubmits a case.
  if(existsSync(join(dir,id+"-started.json"))){save(id,{failure:"interrupted"});return;}
  save(id+"-started",{id,time:new Date().toISOString()});
  const record:RecordCheck={};
  const page=await browser.newPage({viewport:n%2?{width:390,height:844}:{width:1280,height:800}});
  page.setDefaultTimeout(9500);
  const errors:string[]=[];
  let posts=0;
  page.on("pageerror",()=>errors.push("browser error"));
  page.on("request",r=>{if(r.method()==="POST")posts++});
  try{
    await page.goto(url+"#analyze");
    await page.getByLabel("Open policy file").setInputFiles({
      name:"document.txt",mimeType:"text/plain",buffer:Buffer.from(entry.source)
    });
    await page.locator("[data-pages]").waitFor();
    if(entry.question)await page.getByLabel("Your question").fill(entry.question);
    assert.equal(posts,0);
    const start=Date.now();
    const response=page.waitForResponse(r=>r.url()===url+"api/analyze-document",{timeout:142000});
    await page.getByRole("button",{name:"Analyze",exact:true}).click();
    const res=await response;
    record.ms=Date.now()-start;
    record.status=res.status();
    record.body=await res.json();
    const req=res.request().postDataJSON();
    assert.deepEqual(Object.keys(req).sort(),["consent","pages","question"]);
    assert.equal(req.pages.length,1);
    assert.equal(req.pages[0].text.trim().replace(/\r\n/g,"\n"),sent(entry));
    assert.equal(req.question,entry.question.trim().replace(/\r\n/g,"\n"));
    assert.equal(posts,1);
    if(!res.ok()){
      await page.getByRole("alert").first().waitFor();
      record.display=await page.getByRole("alert").first().innerText();
      return;
    }
    const {model,receipt,explanation,usage}=record.body!;
    assert.ok(usage.length>=2&&usage.length<=5&&usage.every(m=>m.input>0&&m.output>0));
    assert.ok(await matchesReceipt(model,receipt));
    assert.ok(receipt.proof?.names.length&&explanation?.text);
    assert.ok(model.rules.every(r=>r.page===1&&entry.source.includes(r.quote)));
    const badge=page.locator("[data-logic-verdict]");
    await badge.waitFor();
    record.display=await badge.innerText();
    const v=receipt.answer.verdict;
    if(v==="yes"||v==="no"||v==="conflict")assert.equal(record.display,verdicts[v]);
    if(!entry.question)assert.equal(model.ask,0);
    else assert.notEqual(model.ask,0);
    assert.equal((await page.locator("[data-explanation]").innerText()).trim(),explanation.text);
    assert.equal(await page.locator("[data-proof]").count(),receipt.proof.names.length);
    assert.ok(await page.locator(".pa-citations blockquote").count());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.equal(errors.length,0);
    await page.getByText("View Lean code",{exact:false}).first().click();
    const download=page.waitForEvent("download");
    await page.getByRole("button",{name:"Download Lean file"}).click();
    const proof=join(dir,id+".lean");
    await (await download).saveAs(proof);
    const audit=execFileSync("lean",[proof],{encoding:"utf8",windowsHide:true,timeout:30000});
    assert.ok(audit.includes(v)&&receipt.proof.names.every(s=>audit.includes("DocumentProof."+s)));
    assert.doesNotMatch(audit,/sorryAx|error:|warning:/);
    record.checked=true;
  }catch(e){
    record.failure=(e instanceof Error?e.message:"Unknown failure").slice(0,240);
  }finally{
    save(id,record);
    await page.close();
  }
}

function score(ref:Case[]){
  const results=ref.map((row,i)=>{
    const r=read(key(i)) as RecordCheck;
    const actual=r.body?.receipt?.answer?.verdict??"incomplete";
    return {id:key(i),domain:row.domain,expected:row.expected,actual,complete:!!r.checked,
      match:!!r.checked&&actual===row.expected,ms:r.ms,microUsd:r.body?.usage?.reduce((a,m)=>a+m.microUsd,0),
      calls:r.body?.usage?.length};
  });
  const totals=(list:typeof results)=>{
    const times=list.flatMap(t=>t.ms?[t.ms]:[]).sort((a,b)=>a-b);
    const cost=list.flatMap(t=>t.microUsd?[t.microUsd]:[]).sort((a,b)=>a-b);
    const median=(a:number[])=>a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null;
    return {count:list.length,complete:list.filter(t=>t.complete).length,matches:list.filter(t=>t.match).length,
      undecided:list.filter(t=>t.complete&&["undetermined","conditional","impossible"].includes(t.actual)).length,
      falseAlarms:list.filter(t=>t.expected==="clear"&&t.actual==="conflict").length,
      missed:list.filter(t=>t.expected==="conflict"&&t.actual==="clear").length,
      wrongDirection:list.filter(t=>["yes","no"].includes(t.actual)&&t.expected!==t.actual).length,
      timed:times.length,medianMs:median(times),metered:cost.length,medianMicro:median(cost),totalMicro:cost.reduce((a,b)=>a+b,0)};
  };
  const summary={q:totals(results.filter(t=>t.domain!=="regulation")),scans:totals(results.filter(t=>t.domain==="regulation")),all:totals(results)};
  if(!existsSync(join(dir,"score.json")))save("score",{summary,results,ref});
  console.log(JSON.stringify(summary));
}

if(mode==="freeze"){
  const items=batch().map(inputs);
  const manifest=signature(items);
  mkdirSync(dir);
  save("frozen",manifest);
  save("inputs",items);
  console.log(manifest);
}else{
  const items:ReturnType<typeof inputs>[]=read("inputs");
  assert.deepEqual(signature(items),read("frozen"));
  if(mode==="live-public"){
    const health=await (await fetch(url+"api/health")).json();
    assert.equal(health.version,revision);
    const browser=await chromium.launch({channel:"chrome"});
    try{
      for(let i=0;i<items.length;i+=2){
        await Promise.all(items.slice(i,i+2).map((item,j)=>check(browser,item,i+j)));
        console.log("Captured",Math.min(items.length,i+2),"of",items.length);
      }
    }finally{await browser.close();}
  }else{
    assert.ok(items.every((_,i)=>existsSync(join(dir,key(i)+".json"))),"Complete all first attempts before scoring");
    const ref=batch();
    assert.deepEqual(signature(ref.map(inputs)),read("frozen"));
    score(ref);
  }
}
