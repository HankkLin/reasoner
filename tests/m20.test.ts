import {expect,test} from "vitest";
import {expect as see} from "@playwright/test";
import {openBrowser,testPreview} from "./support.ts";
import {trackErrors} from "./journey.ts";
import {join} from "node:path";
import {createDocumentAnalyzer} from "../server/analyzeDocument.ts";
import {policyPdf} from "./pdf-cases.ts";

test("GitHub forks change only one fact and leave the license question open",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const p=await browser.newPage({viewport:{width:1280,height:720}});
    p.setDefaultTimeout(4500);
    const errors=trackErrors(p);
    const click=(name:string)=>p.getByRole("button",{name,exact:true}).click();
    const verdict=p.locator("[data-logic-verdict]");
    const checks:number[][]=[];
    const posts:string[]=[];
    p.on("request",r=>{
      if(r.method()==="POST")posts.push(new URL(r.url()).pathname);
      if(r.url().endsWith("/api/reason"))checks.push(r.postDataJSON().model.given);
    });
    await p.goto(pair.url+"/#analyze");
    await p.getByText("Explore examples").click();
    await click("GitHub forks");
    await see(p.getByRole("button",{name:"Confirm and check"})).toBeInViewport({ratio:1});
    await see(p.getByRole("link",{name:"GitHub Terms of Service"})).toHaveAttribute("href",/docs.github.com\/.*github-terms-of-service/);
    expect(checks).toHaveLength(0);
    await click("Confirm and check");
    await see(verdict).toHaveText("Yes");
    await p.locator("[data-step-citation]").filter({hasText:"§D.3"}).first().click();
    await see(p.getByRole("dialog")).toContainText("forked");
    await p.keyboard.press("Escape");
    await click("Add a fork");
    await see(verdict).toHaveText("Not determined");
    await see(p.locator("[data-reasoning-chain]")).toContainText(/fork/i);
    await click("Undo change");
    await see(verdict).toHaveText("Yes");
    expect(checks[1].filter(n=>!checks[0].includes(n))).toHaveLength(1);
    expect(checks[1]).toEqual(checks[0].map(n=>checks[1].includes(n)?n:-n));
    expect(checks[2]).toEqual(checks[0]);
    expect(posts).toEqual(Array(3).fill("/v/"+pair.version+"/api/reason"));
    await p.setViewportSize({width:320,height:680});
    await p.goto(pair.url+"/#analyze/github");
    await see(p.getByRole("heading",{name:/GitHub/})).toBeVisible();
    await see(p.getByRole("button",{name:"Confirm and check"})).toBeVisible();
    expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},90000);

test("scan and question with six native Lean runs, reversible changes and a downloadable proof",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const p=await browser.newPage();
    p.setDefaultTimeout(4800);
    const errors=trackErrors(p);
    const click=(name:string)=>p.getByRole("button",{name,exact:true}).click();
    const verdict=p.locator("[data-logic-verdict]");
    let checks=0;
    p.on("request",r=>{if(r.url().endsWith("/api/reason"))checks++});
    await p.goto(pair.url);
    await click("Analyze a document");
    await p.getByText("Explore examples").click();
    await click("School privacy");
    expect(checks).toBe(0);
    await click("Confirm and scan");
    await see(verdict).toHaveText("Conflict");
    const chain=p.locator("[data-reasoning-chain]");
    const choices=p.locator("[data-conflict-choices] tbody tr");
    await see(choices).toHaveCount(3);
    await see(choices.locator("[data-step-citation]")).toHaveText(["§1","§2","§3"]);
    await see(choices.nth(1)).toContainText(/without the reason/i);
    await see(chain).toContainText(/confidential.*consent/i);
    await choices.nth(1).getByRole("button").click();
    await see(p.getByRole("dialog")).toContainText("Every notice");
    await p.keyboard.press("Escape");
    await click("Try the exception");
    await see(verdict).toHaveText("No conflict found");
    await see(choices).toHaveCount(0);
    await see(chain.locator('[data-kind="case"]')).toContainText(/send a guardian notice without the reason/i);
    await see(chain.locator('[data-kind="fact"]')).not.toHaveAttribute("data-changed","true");
    await see(chain.locator('[data-changed]').first()).toContainText(/notice|reason/i);
    await click("Undo change");
    await see(verdict).toHaveText("Conflict");
    await click("New analysis");
    await p.getByText("Explore examples").click();
    await click("Pro to Plus");
    await click("Confirm and check");
    await see(verdict).toHaveText("Yes");
    await see(chain.locator("[data-reasoning-step]")).toHaveCount(5);
    await chain.locator("[data-step-citation]").last().press("Enter");
    await see(p.getByRole("dialog")).toContainText("Every user");
    await p.keyboard.press("Escape");
    await p.getByText("View Lean code",{exact:false}).first().click();
    await see(p.locator("pre")).toContainText("derivedAnswer");
    const file=p.waitForEvent("download");
    await click("Download Lean file");
    expect((await file).suggestedFilename()).toMatch(/\.lean$/);
    await click("Remove §5");
    await see(verdict).toHaveText("Not determined");
    await see(p.locator("pre")).toBeHidden();
    await see(p.locator("pre")).not.toContainText("derivedAnswer");
    await click("Undo change");
    await see(verdict).toHaveText("Yes");
    expect(checks).toBe(6);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},90000);

test("selected policy → simulated translator → native Lean → linked evidence, with edits and stale responses blocked",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const p=await browser.newPage({viewport:{width:1280,height:720}});
    p.setDefaultTimeout(4000);
    const errors=trackErrors(p),sent:unknown[]=[];
    const post=(name:string)=>p.getByRole("button",{name,exact:true}).click();
    const quote="A recalled item must be returned.";
    const q="Do I have to return my recalled item?";
    const proposal={facts:[{id:"recalled",label:"The item was recalled"}],
      outcomes:[{id:"return",label:"I must return the item"}],
      rules:[{kind:"rule",when:["recalled"],then:"return",quote,page:2}],
      given:["recalled"],ask:"return",assumptions:["One library item."],unresolved:[]};
    let manual=false;
    const inputs:unknown[]=[];
    const analyze=createDocumentAnalyzer({key:async()=>"test-only",send:async(_,init)=>{
      const body=JSON.parse(String(init.body));
      inputs.push(JSON.parse(body.input));
      const mock=body.text.format.name==="explanation"?
        {alignment:"same",verdict:"yes",text:"The recall requires the return.",sources:[1]}:
        manual?{...proposal,unresolved:["Which branch?"]}:proposal;
      return Response.json({status:"completed",output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(mock)}]}]});
    }});
    await p.route("**/api/analyze-document",async route=>{
      const body=route.request().postDataJSON();
      sent.push(body);
      const response=await analyze(new Request(route.request().url(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}),join(pair.root,"builds",pair.version));
      await route.fulfill({status:response.status,json:await response.json()});
    });
    await p.goto(pair.url+"/#analyze");
    await p.getByLabel("Open policy file").setInputFiles({name:"sensitive-file-name.pdf",mimeType:"application/pdf",
      buffer:policyPdf([["Confidential material."],[quote]])});
    await p.getByText("Preview text",{exact:true}).click();
    await see(p.getByText("2 pages",{exact:true})).toBeVisible();
    await p.getByLabel("Include page 1").uncheck();
    await p.getByLabel("Your question").fill(q);
    expect(sent).toHaveLength(0);
    await post("Analyze");
    await see(p.locator("[data-logic-verdict]")).toHaveText("Yes");
    expect(sent).toEqual([{pages:[{page:2,text:quote}],question:q,consent:"analyze"}]);
    expect(inputs).toHaveLength(2);
    expect(JSON.stringify(inputs)).not.toContain("Confidential material");
    expect(JSON.stringify(inputs)).not.toContain("sensitive-file-name");
    await see(p.locator("[data-explanation]")).toContainText("The recall requires the return.");
    await p.locator(".reader-logic > summary").click();
    await see(p.locator("[data-reasoning-chain] [data-step-citation]").first()).toContainText("Page 2");
    await see(p.locator(".pa-citations blockquote")).toHaveText(quote);
    await post("Back");
    manual=true;
    // Explicit re-reading bypasses the local answer and invalidates it on error.
    await post("Read again · API charges apply");
    await see(p.getByRole("alert")).toContainText("Which branch?");
    await see(p.getByRole("alert")).toContainText("No verified answer");
    await see(p.getByRole("alert").locator("blockquote")).toContainText(quote);
    await p.getByRole("alert").getByRole("button",{name:/View in document/}).click();
    await see(p.getByRole("dialog").locator("mark")).toHaveText(quote);
    await p.keyboard.press("Escape");
    await p.getByLabel("Your question").fill("Is the loan due now?");
    await see(p.getByRole("alert")).toHaveCount(0);
    await see(p.getByText("Read again · API charges apply")).toHaveCount(0);
    await see(p.locator("[data-logic-verdict]")).toHaveCount(0);
    expect(inputs).toHaveLength(3);
    expect(errors.filter(e=>!e.includes("422"))).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},90000);
