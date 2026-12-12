import {expect,test} from "vitest";
import {expect as see} from "@playwright/test";
import {openBrowser,testPreview} from "./support.ts";
import {trackErrors} from "./journey.ts";
import {policyPdf} from "./pdf-cases.ts";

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
    await click("School privacy");
    expect(checks).toBe(0);
    await click("Confirm and scan");
    await see(verdict).toHaveText("Conflict");
    await see(p.locator("[data-logic-list] button")).toHaveCount(3);
    await click("Next step");
    await see(p.locator("[data-logic-quote]")).toContainText("Every notice");
    await click("Try the exception");
    await see(verdict).toHaveText("No conflict found");
    await click("Undo change");
    await see(verdict).toHaveText("Conflict");
    await click("New analysis");
    await click("Pro to Plus");
    await click("Confirm and check");
    await see(verdict).toHaveText("Yes");
    await see(p.locator("[data-logic-list] button")).toHaveCount(5);
    await p.locator("[data-logic-list] button").first().press("End");
    await see(p.locator("[data-logic-quote]")).toContainText("Every user");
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
    await p.route("**/api/translate",async route=>{
      sent.push(route.request().postDataJSON());
      await route.fulfill({json:{proposal:manual?{...proposal,unresolved:["Which branch?"]}:proposal,model:"gpt-5.4-mini"}});
    });
    await p.goto(pair.url+"/#analyze");
    await p.getByLabel("Open policy file").setInputFiles({name:"sensitive-file-name.pdf",mimeType:"application/pdf",
      buffer:policyPdf([["Confidential material."],[quote]])});
    await see(p.getByText("2 pages",{exact:true})).toBeVisible();
    await p.getByLabel("Include page 1").uncheck();
    await p.getByLabel(/checked.*reading order/i).check();
    await p.getByLabel("Your question").fill(q);
    await post("Review with OpenAI");
    const dialog=p.getByRole("dialog");
    await see(dialog).toContainText("API");
    await see(dialog).not.toContainText("Confidential material");
    await p.keyboard.press("Escape");
    expect(sent).toHaveLength(0);
    await post("Review with OpenAI");
    await post("Send to OpenAI");
    await see(p.getByRole("heading",{name:"Review the rules"})).toBeVisible();
    expect(sent).toEqual([{pages:[{page:2,text:quote}],question:q,consent:"send-selected-text"}]);
    await see(p.getByText("One library item.",{exact:false})).toBeVisible();
    await post("Confirm and check");
    await see(p.locator("[data-logic-verdict]")).toHaveText("Yes");
    await see(p.locator("[data-logic-quote]")).toHaveText(quote);
    await see(p.locator(".pa-evidence")).toContainText("Page 2");
    await post("Back to document");
    manual=true;
    await post("Review with OpenAI");await post("Send to OpenAI");
    await see(p.getByRole("button",{name:"Confirm and check"})).toBeDisabled();
    await see(p.getByText("Which branch?")).toBeVisible();
    await post("Edit rules");
    await post("I addressed this");
    await post("Review interpretation");
    await see(p.getByRole("button",{name:"Confirm and check"})).toBeEnabled();
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},90000);
