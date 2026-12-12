import {test,expect} from "vitest";
import {openBrowser,testPreview} from "./support.ts";
import {expect as see} from "@playwright/test";
import {policyPdf} from "./pdf-cases.ts";
import {createDocumentAnalyzer} from "../server/analyzeDocument.ts";
import {meteredProvider,withCapacity} from "../server/analysisProvider.ts";
import {join} from "node:path";
import {matchesReceipt} from "../server/shared/evidence.ts";

const question="May I renew my loan on hold?";
const pages=[{page:1,text:"A loan on hold cannot be renewed."}];
const translation={facts:[{id:"hold",label:"The loan is on hold"}],outcomes:[{id:"renew",label:"Renewal is allowed"}],
  rules:[{kind:"rule",when:["hold"],then:"!renew",page:1,quote:pages[0].text}],
  ask:"renew",given:["hold"],unresolved:[],assumptions:[]};
const body=()=>new Request("http://localhost/api/analyze-document",{method:"POST",
  headers:{"content-type":"application/json"},body:JSON.stringify({consent:"analyze",pages,question})});
const provider=(value:unknown)=>Response.json({status:"completed",usage:{input_tokens:30,output_tokens:20},
  output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(value)}]}]});
const prose={alignment:"same",verdict:"no",text:"A hold prevents renewal.",sources:[1]};

test("a broken source link gets one automatic second reading, never an invented source",async()=>{
  const pair=await testPreview();
  try{
    for(const recover of [true,false]){
      const calls:string[]=[];
      const analyze=createDocumentAnalyzer({key:async()=>"offline",send:async(_,init)=>{
        const data=JSON.parse(String(init.body));
        calls.push(data.text.format.name);
        if(data.text.format.name==="explanation"){
          expect(JSON.parse(data.input).context).toEqual(pages);
          return provider(prose);
        }
        expect(JSON.parse(data.input).question).toBe(question);
        return provider({...translation,rules:[{...translation.rules[0],quote:recover&&calls.length===2?"1":"9-10"}]});
      }});
      const res=await analyze(body(),join(pair.root,"builds",pair.version));
      const result=await res.json();
      expect(calls).toEqual(["policy_reading","policy_reading",...(recover?["explanation"]:[])]);
      expect(res.status).toBe(recover?200:422);
      expect(result.usage.length).toBe(calls.length);
      if(recover)expect(result.model.rules[0].quote).toBe(pages[0].text);
      else expect(result.receipt).toBeUndefined();
    }
  }finally{await pair.stop();}
});

test("an invented scope restriction cannot produce the opposite of a documented right",async()=>{
  const pair=await testPreview();
  try{
    const contradiction={...translation,rules:[...translation.rules,{...translation.rules[0],then:"renew",kind:"scope"}]};
    let calls=0;
    const analyze=createDocumentAnalyzer({key:async()=>"offline",send:async(_,init)=>{
      calls++;
      return provider(JSON.parse(String(init.body)).text.format.name==="policy_reading"?contradiction:
        {...prose,verdict:"conflict",text:"Renewal is both allowed and not allowed."});
    }});
    const res=await analyze(body(),join(pair.root,"builds",pair.version));
    expect(res.status).toBe(422);
    expect(calls).toBe(2);
    expect((await res.json()).receipt).toBeUndefined();
  }finally{await pair.stop()}
});

test("integration controls cover polarity, missing evidence, stale proof and disagreement",async()=>{
  const pair=await testPreview();
  try{
    const dir=join(pair.root,"builds",pair.version);
    const run=async(proposal:unknown,answer:unknown,root=dir)=>{
      let calls=0;
      const analyze=createDocumentAnalyzer({key:async()=>"test-only",send:async(_,init)=>{
        const data=JSON.parse(String(init.body));
        expect(data.store).toBe(false);
        expect(data.tools).toBeUndefined();
        if(++calls===1)return provider(proposal);
        expect(JSON.parse(data.input).question).toBe(question);
        expect(data.text.format.name).toBe("explanation");
        return provider(answer);
      }});
      const res=await analyze(body(),root);
      return {calls,status:res.status,data:await res.json()};
    };
    const inverse=await run({...translation,ask:"!renew"},{...prose,alignment:"opposite"});
    expect(inverse).toMatchObject({calls:2,status:200,data:{receipt:{answer:{verdict:"no"}},model:{ask:2}}});
    expect(await matchesReceipt(inverse.data.model,inverse.data.receipt)).toBe(true);
    expect(inverse.data.usage).toHaveLength(2);
    expect(await run(translation,{...prose,verdict:"yes"})).toMatchObject({status:422,calls:2});
    expect(await run(translation,{...prose,text:"Yes, always."})).toMatchObject({status:422,calls:2});
    expect(await run({...translation,unresolved:["The meaning of a hold is unclear."]},prose)).toMatchObject({status:422,calls:1});
    expect(await run(translation,prose,join(dir,"missing"))).toMatchObject({status:503,calls:1});
    expect(await run(translation,{...prose,sources:[999]})).toMatchObject({data:{explanation:null}});
  }finally{await pair.stop()}
},60000);

test("no hourly throttle, two concurrent requests and a per-analysis cost guard",async()=>{
  let active=0,peak=0,total=0;
  const run=withCapacity(async()=>{
    active++;total++;peak=Math.max(peak,active);
    await new Promise(resolve=>setTimeout(resolve,2));
    active--;return Response.json({});
  });
  for(let i=0;i<7;i++)await Promise.all(Array.from({length:4},()=>run()));
  expect(peak).toBe(2);
  expect(total).toBe(28);
  let calls=0;
  const {request}=meteredProvider(async()=>{calls++;return provider({})});
  const res=await request("https://api.openai.com/v1/responses",{body:JSON.stringify({
    model:"gpt-5.4-mini",max_output_tokens:6500,input:"x".repeat(150000),store:false
  })});
  expect(res.status).toBe(413);expect(calls).toBe(0);
});

test("a file needs one action, no provider UI or manual rules, and a failed service preserves it",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(3500);
    const requests:string[]=[];
    page.on("request",r=>{if(r.method()==="POST")requests.push(r.url())});
    await page.goto(pair.url+"/#analyze");
    await page.getByLabel("Open policy file").setInputFiles({name:"private-name.pdf",mimeType:"application/pdf",
      buffer:policyPdf([["A guest may bring a single companion."]])});
    const analyze=page.getByRole("button",{name:"Analyze",exact:true});
    await see(analyze).toBeEnabled();
    await see(page.getByText("Review with OpenAI")).toHaveCount(0);
    await page.getByLabel("Your question").fill("Can guests bring a companion?");
    expect(requests).toHaveLength(0);
    const next=page.waitForRequest(r=>r.method()==="POST");
    await analyze.click();
    const req=await next;
    expect(req.url()).toContain("/api/analyze-document");
    expect(req.postData()).not.toContain("private-name");
    expect(req.postDataJSON()).toMatchObject({pages:[{page:1,text:"A guest may bring a single companion."}],question:"Can guests bring a companion?"});
    await see(page.getByRole("alert")).toBeVisible();
    await see(page.getByLabel("Your question")).toHaveValue("Can guests bring a companion?");
    await see(page.locator("[data-logic-verdict]")).toHaveCount(0);
    expect(requests).toHaveLength(1);
  }finally{await browser.close();await pair.stop()}
},40000);
