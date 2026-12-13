import {test,expect} from "vitest";
import {openBrowser,testPreview} from "./support.ts";
import {expect as see} from "@playwright/test";
import {policyPdf} from "./pdf-cases.ts";
import {createDocumentAnalyzer} from "../server/analyzeDocument.ts";
import {meteredProvider,withCapacity,translationSettings} from "../server/analysisProvider.ts";
import {join} from "node:path";
import {matchesReceipt} from "../server/shared/evidence.ts";
import {indexPassages} from "../server/passages.ts";
import {focus} from "../server/focus.ts";
import {selection} from "../server/shared/translation.ts";
import {listen} from "../scripts/http.ts";
import {startPreview} from "../scripts/preview.ts";
import {checkPolicy} from "../server/reason.ts";
import {certify} from "../server/certify.ts";
import {layout,scan} from "./accessibility.ts";

test("offline display control uses a native receipt for deduplicated evidence, what-if checks and repeat questions",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  const quoted="A loan on hold cannot be renewed or extended.";
  const text="Renewals\n\n"+quoted+"\n\nSee your branch for details.";
  const model={facts:["The loan is on hold"],outcomes:["Renewal is allowed","An extension is allowed"],
    rules:[-2,-3].map(then=>({when:[1],then,page:1,kind:"rule" as const,quote:quoted})),given:[1],ask:2,unresolved:[]};
  const receipt=await certify((await checkPolicy(model,join(pair.root,"builds",pair.version)))!);
  expect(receipt?.answer.verdict).toBe("no");
  try{
    const p=await browser.newPage({viewport:{width:390,height:844}});
    p.setDefaultTimeout(2400);
    let analyses=0;
    const local:string[]=[];
    p.on("request",r=>{if(r.url().endsWith("/api/reason"))local.push(r.postDataJSON().mode)});
    await p.route("**/api/analyze-document",async route=>{
      analyses++;
      await route.fulfill({json:{model,receipt,partial:true,explanation:{text:"A hold prevents both renewal and extension.",sources:[1,2]},assumptions:[],uncited:[],usage:[]}});
    });
    await p.goto(pair.url+"/#analyze");
    const button=(name:string)=>p.getByRole("button",{name,exact:true});
    await button("Paste text").click();
    await p.getByLabel("Document text").fill(text);
    await p.getByLabel("Your question").fill("Can I renew my held loan?");
    await button("Analyze").click();
    const verdict=p.locator("[data-logic-verdict]");
    await see(verdict).toHaveText("No");
    expect(await p.locator(".pa-citations blockquote").count()).toBe(1);
    await p.locator("[data-source-passages] > summary").click();
    await p.locator(".pa-citations").getByRole("button",{name:/View in document/}).first().click();
    await see(p.getByRole("dialog").locator("mark")).toHaveText(quoted);
    await see(p.getByRole("dialog")).toContainText("See your branch");
    await p.keyboard.press("Escape");
    await p.getByText("What if?",{exact:false}).first().click();
    await p.getByLabel("The loan is on hold",{exact:true}).selectOption("no");
    await button("Check this change").click();
    await see(verdict).toHaveText("Not determined");
    await see(p.getByText(/Partial reading/)).toBeVisible();
    await see(p.locator("[data-explanation]")).toHaveCount(0);
    await see(p.locator(".pa-citations blockquote")).toContainText(quoted);
    const reasoning=p.locator(".reader-logic");
    await see(reasoning.locator("[data-changed]").first()).toBeVisible();
    await see(reasoning.locator("[data-kind=gap]")).toContainText(/both outcomes/i);
    expect(local).toEqual(["hypothetical"]);
    await button("Restore original answer").first().click();
    await see(verdict).toHaveText("No");
    await see(reasoning.locator("[data-changed], [data-kind=gap]")).toHaveCount(0);
    await see(reasoning.locator("[data-reasoning-chain]")).toBeVisible();
    expect(analyses).toBe(1);
    await scan(p,"answer with local tools");await layout(p,"answer with local tools");
    await button("Back").click();
    await button("Analyze").click();
    await see(verdict).toHaveText("No");
    expect(analyses).toBe(1);
    await button("Ask another question").click();
    await see(p.getByLabel("Document text")).toHaveValue(text);
    await see(p.getByLabel("Your question")).toHaveValue("");
    await p.getByLabel("Your question").fill("Could a held loan be renewed?");
    await button("Analyze").click();
    await see(verdict).toHaveText("No");
    expect(analyses).toBe(2);
    await button("New document").click();
    await button("Paste text").click();
    await see(p.getByLabel("Document text")).toHaveValue("");
    await p.getByLabel("Document text").fill(text);
    await p.getByLabel("Your question").fill("Can I renew my held loan?");
    await button("Analyze").click();
    await see(verdict).toHaveText("No");
    expect(analyses).toBe(3);
    await button("Ask another question").click();
    const editor=p.getByLabel("Document text");
    await editor.focus();
    await editor.press("End");
    await editor.pressSequentially(" amended",{delay:50});
    await see(editor).toBeFocused();
    await see(editor).toHaveValue(/ amended/);
    await see(button("Back")).toHaveCount(0);
    await see(verdict).toHaveCount(0);
  }finally{await browser.close();await pair.stop();}
},60000);
test("the document preview opens the selected analysis page without replacing stable",async()=>{
  const app=await startPreview("unactivated","unused",0,0,()=>"test-analysis");
  try{
    const entry=await fetch(app.url,{redirect:"manual"});
    expect(entry.headers.get("location")).toBe("/v/test-analysis/#analyze");
    expect(await (await fetch(app.url+"/versions")).json()).toEqual({current:"test-analysis"});
  }finally{await app.stop();}
});

test("a scope-limited eligibility result is explicitly bounded, and a general request can trigger a scan",async()=>{
  const pair=await testPreview();
  try{
    const dir=join(pair.root,"builds",pair.version);
    async function submit(task:"criteria"|"scan",question:string){
      const isScan=task==="scan";
      const run=createDocumentAnalyzer({key:async()=>"offline",send:async(_,init)=>{
        const payload=JSON.parse(String(init.body));
        if(payload.text.format.name==="explanation"){
          const info=JSON.parse(payload.input);
          expect(info.task).toBe(task);
          return provider({...prose,verdict:isScan?"clear":"no"});
        }
        return provider({...translation,task,ask:isScan?"":"renew",given:isScan?[]:["hold"]});
      }});
      const res=await run(new Request("http://localhost/",{method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({pages,question,consent:"analyze"})}),dir);
      expect(res.status).toBe(200);
      return res.json();
    }
    expect(await submit("criteria","Is my held loan eligible for renewal?")).toMatchObject({task:"criteria",explanation:{text:prose.text}});
    expect(await submit("scan","Please see if these rules can all be followed at once.")).toMatchObject({task:"scan",model:{ask:0}});
  }finally{await pair.stop();}
},30000);

test("a missing exception can be recovered once, only using newly included evidence",async()=>{
  const pair=await testPreview(),dir=join(pair.root,"builds",pair.version);
  try{
    const text=pages[0].text+" "+"The borrowing desk has a window. ".repeat(8)+"A hold includes a reservation."+" The library has a fountain.".repeat(640);
    for(const extra of [false,true]){
      const calls:string[]=[];
      const run=createDocumentAnalyzer({key:async()=>"offline",send:async(_,init)=>{
        const req=JSON.parse(String(init.body)),name=req.text.format.name;
        calls.push(name);
        if(name==="passage_selection")return provider({lines:[1]});
        if(name==="explanation")return provider(prose);
        const lines=JSON.parse(req.input).pages[0].lines;
        const rule={...translation.rules[0],quote:"1"};
        if(calls.length===2){
          expect(lines[10]).toBeUndefined();
          return provider({...translation,rules:[rule],unresolved:["The meaning of a hold is missing."]});
        }
        expect(lines[10]).toBe("A hold includes a reservation.");
        return provider({...translation,rules:[rule,...(extra?[{...rule,quote:"10",when:["reservation"],then:"hold"}]:[])],
          facts:[...translation.facts,{id:"reservation",label:"A reservation exists"}]});
      }});
      const res=await run(new Request("http://localhost/",{method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({pages:[{page:1,text}],question,consent:"analyze"})}),dir);
      const body=await res.json();
      expect(calls).toEqual(["passage_selection","policy_reading","policy_reading",...(extra?["explanation"]:[])]);
      expect(body.usage).toHaveLength(calls.length);
      expect(res.status).toBe(extra?200:422);
      if(extra)expect(body.expanded).toBe(true);
      else expect(body.error).toContain("meaning of a hold");
    }
  }finally{await pair.stop();}
},30000);

test("long documents travel in full and a late exception stays citable",async()=>{
  const exception="Tenants can opt out of rent reminders.";
  const doc={pages:[{page:1,text:"A tenant has an account. ".repeat(9000)+exception}],question:"Can I opt out of rent reminders?"};
  expect(selection.safeParse(doc).success).toBe(true);
  const reading=indexPassages(doc);
  expect(reading.restore(1,"9001")).toBe(exception);
  const app=await listen(0,async req=>Response.json((await req.json()).pages[0].text.length));
  try{
    const body=JSON.stringify(doc);
    const res=await fetch(app.url+"/v/test/api/analyze-document",{method:"POST",body});
    expect(res.status).toBe(200);
    expect(await res.json()).toBe(doc.pages[0].text.length);
    expect((await fetch(app.url+"/api/reason",{method:"POST",body})).status).toBe(413);
  }finally{await app.stop();}
});

test("very long sources report limited coverage and cannot cite skipped lines",()=>{
  const doc={pages:[{page:1,text:"A member can sign in. ".repeat(30000)+"Opting out erases recorded geolocation."}],question:"How do I erase recorded geolocation?"};
  const reading=indexPassages(doc);
  expect(reading.partial).toBe(true);
  expect(Buffer.byteLength(JSON.stringify(reading.payload))).toBeLessThan(450000);
  expect(reading.restore(1,"30001")).toContain("geolocation");
  const lines=reading.payload.pages[0].lines;
  const skipped=Array.from({length:30000},(_,i)=>i+1).find(i=>!lines[i]);
  expect(skipped).toBeTruthy();
  expect(()=>reading.restore(1,String(skipped))).toThrow();
});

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
      else {expect(result.receipt).toBeUndefined();expect(result.evidence).toBeUndefined();}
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

test("a long agreement keeps a distant qualifier and restricts the second reading to actual evidence",async()=>{
  const pair=await testPreview();
  try{
    const calls:string[]=[];
    const page={page:1,text:"Membership terms apply. "+"There is a lobby at the entrance. ".repeat(3500)+pages[0].text};
    const analyze=createDocumentAnalyzer({key:async()=>"offline",send:async(_,init)=>{
      const data=JSON.parse(String(init.body)),name=data.text.format.name;
      calls.push(name);
      if(name==="passage_selection"){
        expect(data.model).toBe("gpt-6-luna");
        expect(JSON.parse(data.input).lines[3502]).toBe(pages[0].text);
        return provider({lines:[1,3502]});
      }
      if(name==="policy_reading"){
        const lines=JSON.parse(data.input).pages[0].lines;
        expect(data.model).toBe("gpt-6.2-sol");
        expect(lines[1]).toBe("Membership terms apply.");
        expect(lines[700]).toBeUndefined();
        expect(lines[3502]).toBe(pages[0].text);
        return provider({...translation,rules:[{...translation.rules[0],quote:"3502"}]});
      }
      return provider(prose);
    }});
    const result=await analyze(new Request("http://localhost/",{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({pages:[page],question,consent:"analyze"})}),join(pair.root,"builds",pair.version));
    expect(calls).toEqual(["passage_selection","policy_reading","explanation"]);
    expect(result.status).toBe(200);
    expect((await result.json()).model.rules[0].quote).toBe(pages[0].text);
  }finally{await pair.stop();}
});

test("only output exhaustion permits another attempt, with a cheaper bounded reader",async()=>{
  const pair=await testPreview();
  try{
    for(const reason of ["max_output_tokens","content_filter"]){
      const models:string[]=[];
      const analyze=createDocumentAnalyzer({key:async()=>"offline",send:async(_,init)=>{
        const data=JSON.parse(String(init.body));
        models.push(data.model);
        return models.length===1?Response.json({status:"incomplete",incomplete_details:{reason},output:[],
          usage:{input_tokens:1100,output_tokens:3300}}):provider(models.length===2?translation:prose);
      }});
      const res=await analyze(body(),join(pair.root,"builds",pair.version));
      if(reason==="content_filter"){
        expect(res.status).toBe(422);
        expect(models).toHaveLength(1);
      }else{
        expect(res.status).toBe(200);
        expect(models).toEqual(["gpt-6.2-sol","gpt-6.1-terra","gpt-6.1-terra"]);
      }
    }
  }finally{await pair.stop();}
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
    expect(inverse.data.receipt?.proof?.names).toContain("derivedAnswer");
    expect(inverse).toMatchObject({calls:2,status:200,data:{receipt:{answer:{verdict:"no"}},model:{ask:2}}});
    expect(await matchesReceipt(inverse.data.model,inverse.data.receipt)).toBe(true);
    expect(inverse.data.usage).toHaveLength(2);
    expect(await run(translation,{...prose,verdict:"yes"})).toMatchObject({status:422,calls:2});
    expect(await run(translation,{...prose,text:"Yes, always."})).toMatchObject({status:422,calls:2});
    const gap=await run({...translation,unresolved:["The meaning of a hold is unclear."]},prose);
    expect(gap).toMatchObject({status:422,calls:1,data:{evidence:[{page:1,quote:pages[0].text}]}});
    expect(gap.data.receipt).toBeUndefined();
    expect(await run(translation,prose,join(dir,"missing"))).toMatchObject({status:503,calls:1});
    expect(await run(translation,{...prose,sources:[999]})).toMatchObject({data:{explanation:null}});
  }finally{await pair.stop()}
},60000);

test("current model rates and automatic selection keep full policies within the analysis budget",async()=>{
  const docs=["Short","y".repeat(36000),"x".repeat(245000)];
  const choices=docs.map(input=>translationSettings(input));
  expect(choices.map(c=>c.model)).toEqual(["gpt-6.2-sol","gpt-6.1-terra","gpt-6-luna"]);
  for(let i=0;i<docs.length;i++){
    const meter=meteredProvider(async()=>provider({}));
    const sent=await meter.request("https://api.openai.com/v1/responses",{
      body:JSON.stringify({...choices[i],input:docs[i],store:false})
    });
    expect(sent.status).toBe(200);
    expect(meter.usage[0]).toMatchObject({model:choices[i].model,microUsd:[260,130,13][i]});
  }
});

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
    model:"gpt-6.2-sol",max_output_tokens:6500,input:"x".repeat(150000),store:false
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

test("a single short page can still contain more clauses than fit in one check",async()=>{
  const page={page:1,text:Array.from({length:51},(_,i)=>"Clause "+(i+1)+" applies.").join(" ")};
  let calls=0;
  const providerForDensePage=async()=>{
    calls++;
    return provider({topics:[{title:"Start",lines:[1]},{title:"Last",lines:[51]}]});
  };
  const groups=await focus(indexPassages({pages:[page],question:""}),providerForDensePage,"offline",new AbortController().signal);
  expect(groups).toHaveLength(2);
  expect(calls).toBe(1);
  await focus(indexPassages({pages:[page],question:"Is clause 1 applicable?"}),providerForDensePage,"offline",new AbortController().signal);
  expect(calls).toBe(1);
});

test("a long blank scan checks two independent topics, surfaces conflict first and retains a useful partial result",async()=>{
  const pair=await testPreview(),dir=join(pair.root,"builds",pair.version);
  try {
    for(const omit of [false,true]){
      const rules=["Borrowers must show their card.","Visitors must keep their badge on.","Visitors must remove their badge."];
      const page={page:1,text:rules[0]+" "+"The building has an old door. ".repeat(800)+rules.slice(1).join(" ")};
      const calls:string[]=[];
      const run=createDocumentAnalyzer({key:async()=>"offline",send:async(_,init)=>{
        const data=JSON.parse(String(init.body)),name=data.text.format.name;
        const input=JSON.parse(data.input);
        calls.push(name);
        if(name==="passage_selection"){
          expect(input.lines[803]).toBe(rules[2]);
          return provider({topics:[{title:"Loan cards",lines:[1]},{title:"Visitor badges",lines:[802,803]}]});
        }
        if(name==="explanation"){
          expect(data.text.format.schema.required).toContain("topic");
          return provider({...prose,verdict:input.verdict,sources:input.verdict==="clear"?[1]:[1,2],
            topic:input.verdict==="clear"?"Borrower identification":"Keeping a badge on"});
        }
        const lines=input.pages[0].lines;
        const card=!!lines[1];
        expect(!!lines[802]).toBe(!card);
        return provider({facts:[],outcomes:[{id:"show",label:card?"Show card":"Keep badge on"}],
          rules:(card?["1"]:["802","803"]).map((quote,i)=>({kind:"rule",when:[],then:i?"!show":"show",page:1,quote})),
          given:[],ask:"",task:"scan",assumptions:[],unresolved:omit&&!card?["The badge type is unclear."]:[]});
      }});
      const response=await run(new Request("http://localhost/",{method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({pages:[page],question:"",consent:"analyze"})}),dir);
      const data=await response.json();
      expect(response.status).toBe(200);
      expect(data.partial).toBe(true);
      expect(calls).toEqual(["passage_selection","policy_reading","explanation","policy_reading",...(omit?[]:["explanation"])]);
      expect(data.usage).toHaveLength(calls.length);
      expect(data.topic).toBe(omit?"Borrower identification":"Keeping a badge on");
      expect(data.receipt.answer.verdict).toBe(omit?"clear":"conflict");
      if(omit)expect(data.unchecked).toEqual(["Visitor badges"]);
      else {
        expect(data.others).toHaveLength(1);
        expect(data.others[0].topic).toBe("Borrower identification");
        expect(data.others[0].receipt.answer.verdict).toBe("clear");
        expect(await matchesReceipt(data.others[0].model,data.others[0].receipt)).toBe(true);
      }
    }
  }finally{await pair.stop();}
},45000);

test("a what-happens question gets every forced consequence and keeps optional outcomes open",async()=>{
  const pair=await testPreview(),dir=join(pair.root,"builds",pair.version);
  try{
    const texts=["On cancellation a pass is closed.","A closed pass loses access.","Residents with a deposit may request a refund."];
    const question="What happens to my pass when I cancel?";
    const read={task:"explain",facts:[{id:"cancel",label:"Pass is cancelled"},{id:"deposit",label:"A resident has a deposit"}],
      outcomes:[{id:"closed",label:"Pass is closed"},{id:"entry",label:"Pass grants entry"},{id:"refund",label:"A refund may be requested"}],
      rules:["closed","!entry","refund"].map((then,i)=>({kind:"rule",when:[["cancel","closed","deposit"][i]],then,page:1,quote:String(i+1)})),
      ask:"",given:["cancel"],unresolved:[],assumptions:[]};
    const answer="The pass closes when you cancel it, so you lose access.";
    const calls:string[]=[];
    const analyze=createDocumentAnalyzer({key:async()=>"offline",send:async(_,init)=>{
      const req=JSON.parse(String(init.body));
      const data=JSON.parse(req.input);
      calls.push(req.text.format.name);
      if(req.text.format.name==="policy_reading")return provider(read);
      expect(data.question).toBe(question);
      expect(data.task).toBe("explain");
      expect(data.consequences).toEqual([3,-4]);
      return provider({alignment:"same",text:answer,verdict:"clear",sources:[1,2]});
    }});
    const res=await analyze(new Request("http://localhost/",{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({pages:[{page:1,text:texts.join(" ")}],question,consent:"analyze"})}),dir);
    const data=await res.json();
    expect(res.status).toBe(200);
    expect(data.explanation?.text).toBe(answer);
    expect(calls).toEqual(["policy_reading","explanation"]);
    expect(data.receipt.proof.names).toEqual(expect.arrayContaining(["consequence3","consequence4"]));
    expect(data.receipt.proof.names).not.toContain("consequence5");
    expect(await matchesReceipt(data.model,data.receipt)).toBe(true);
  }finally{await pair.stop();}
},30000);

test("deduction citations select the exact passage and return mobile focus to their own step",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const change="§8. Changing plans ends Pro and keeps registration active.";
    const benefit="§11. If Pro ends and registration stays active, Chat remains available.";
    const text=[change,benefit,change].join("\n\n");
    const rule=(when:number[],then:number,quote:string)=>({kind:"rule" as const,when,then,page:1,quote});
    const model={facts:["I change plans"],outcomes:["Pro ends","Registration stays active","Chat remains available"],
      rules:[rule([1],2,change),rule([1],3,change),rule([2,3],4,benefit)],given:[1],ask:4,unresolved:[]};
    const receipt=await certify((await checkPolicy(model,join(pair.root,"builds",pair.version)))!);
    expect(receipt?.answer.verdict).toBe("yes");
    const p=await browser.newPage({viewport:{width:1280,height:840},reducedMotion:"reduce"});
    p.setDefaultTimeout(3000);
    let requests=0;
    await p.route("**/api/analyze-document",route=>{
      requests++;
      return route.fulfill({json:{model,receipt,explanation:{text:"Chat remains available after the change.",sources:[3,1,2]},
        assumptions:[],uncited:[],usage:[]}});
    });
    await p.goto(pair.url+"/#analyze");
    const button=(name:string)=>p.getByRole("button",{name,exact:true});
    await button("Paste text").click();
    await p.getByLabel("Document text").fill(text);
    await p.getByLabel("Your question").fill("Do I keep Chat if I change plans?");
    await button("Analyze").click();
    await p.locator(".reader-logic > summary").click();
    const panel=p.locator(".pa-citations");
    const source=panel.locator("blockquote:visible");
    const citation=(section:number)=>p.getByRole("button",{name:"View source · §"+section+" · Page 1",exact:true}).first();
    await see(panel.locator("blockquote")).toHaveCount(2);
    await see(source).toHaveText(benefit);
    await see(panel).toHaveCSS("position","sticky");
    await citation(8).press("Enter");
    await see(source).toHaveText(change);
    await see(source).toBeInViewport();
    await see(p.getByRole("dialog")).toHaveCount(0);
    await button("Next passage").click();
    await see(source).toHaveText(benefit);
    await p.setViewportSize({width:1280,height:380});
    await see(panel).not.toHaveCSS("position","sticky");
    for(const width of [768,390,320]){
      await p.setViewportSize({width,height:780});
      await citation(8).click();
      if(width>760)await see(source).toHaveText(change);
      else {
        const sheet=p.getByRole("dialog");
        await see(sheet.locator("mark")).toHaveText(change);
        await see(sheet).toContainText("more than once");
        await see(sheet).not.toContainText(benefit);
        if(width===320)await scan(p,"source sheet on a small screen");
        await p.keyboard.press("Escape");
        await see(citation(8)).toBeFocused();
        await see(citation(8)).toBeInViewport();
        await citation(11).press("Enter");
        await see(sheet.locator("mark")).toHaveText(benefit);
        await sheet.getByRole("button",{name:"Back",exact:true}).click();
        await see(citation(11)).toBeFocused();
      }
      // Firefox can keep the last layout of controls inside a closed
      // disclosure after resize. Measure this field at its visible width.
      const whatIf=p.locator(".pa-hypothesis > summary");
      await whatIf.click();
      await see(p.getByRole("combobox",{name:"I change plans"})).toBeVisible();
      await layout(p,"reader citations and conditions at "+width);
      await whatIf.click();
      await layout(p,"reader citations at "+width);
    }
    await scan(p,"expanded reasoning");
    expect(requests).toBe(1);
  }finally{await browser.close();await pair.stop();}
},60000);
