import {expect,test} from "vitest";
import {expect as see,type Page} from "@playwright/test";
import {parseRule} from "../server/language.ts";
import {analyzeMembership} from "../server/membership.ts";
import {openBrowser,testPreview} from "./support.ts";
import {example} from "./member-cases.ts";
import {layout,scan} from "./accessibility.ts";
import {trackErrors} from "./journey.ts";
import {policyPdf} from "./pdf-cases.ts";

const rule="When Gold expires, remove all Gold benefits.";
const plan="Gold grants: Workshop, Office hours.";
const life="Lifetime grants: Workshop.";
const ask="Will I keep access to Office hours when Gold expires?";
const read=(text:string)=>parseRule({domain:"membership",text});

test("a single valid list identifies what is missing but cannot supply facts or a verdict",async()=>{
  for(const [given,missing] of [[plan,"Lifetime"],[life,"Gold"]]){
    for(const policy of [given+" "+rule,ask+"\n"+rule+"\n"+given,rule+" Keep lifetime access. "+given]){
      const parsed=read(policy);
      expect(parsed).toMatchObject({supported:false,needsList:missing});
      expect(parsed.issues).toHaveLength(1);
      expect(parsed.issues[0]).toContain(missing+" grants");
      expect(parsed.issues[0]).not.toContain("Course");
      expect(parsed.mappings).toBeUndefined();
      expect(parsed.needsRule).toBeUndefined();
      const result=await analyzeMembership({...example(),proposal:policy.replaceAll("Gold","Pro")},".");
      expect(result.verdict).toBe("Unknown");
      expect(result.proof).toBeNull();
    }
  }
  const quoted=read(life+' When "Gold Plus" expires, remove all "Gold Plus" benefits.');
  expect(quoted).toMatchObject({supported:false,needsList:"Gold Plus"});
});

test("a second problem prevents assisted list completion",()=>{
  for(const text of [
    plan,ask+" "+plan,life+" "+ask,rule+" Gold grants: .",
    rule+" Silver grants: Workshop.",rule+" "+life+" Silver grants: Workshop.",
    rule+" "+life+" "+life,rule+" "+plan+" "+plan,
    rule+" "+life+" Gold grants: Workshop except on Tuesdays.",
    rule+" "+plan+" Unless a refund is pending.",rule+" "+life+" "+ask+" "+ask,
    rule+" "+life+" "+ask.replace("Gold","Silver"),
    rule+" "+plan+" When Gold expires, remove only Gold grants.",
    rule+" Lifetime grants: Workshop, Workshop.",rule+" Gold grants: Seminar if paid.",
    rule+" Gold grants: Chat. Will Workshop stay if I cancel Gold?"
  ]){
    const parsed=read(text);
    expect(parsed.supported,text).toBe(false);
    expect(parsed,text).not.toHaveProperty("needsList");
  }
  for(const text of [rule,rule+" "+life+" "+plan,ask+"\n"+rule]){
    expect(read(text).supported,text).toBe(true);
    expect(read(text)).not.toHaveProperty("needsList");
  }
});

function controls(page:Page){
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  const field=(name:string)=>page.getByRole("textbox",{name,exact:true});
  return {button,field,click:(name:string)=>button(name).click(),
    editor:field("Proposed rule"),add:button("Add to draft"),confirm:button("Confirm and replay")};
}

test.each([1280,390])("a question keeps the policy, one purchase and a separate new list at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    page.setDefaultTimeout(4500);
    const {editor,field,click,button,confirm,add}=controls(page);
    const errors=trackErrors(page),posts:string[]=[];
    await page.route("**/*",r=>{
      const req=r.request();
      if(new URL(req.url()).origin!==pair.url){errors.push("external request");return r.abort()}
      if(req.method()==="POST") posts.push(req.postData()!);
      return r.continue();
    });
    await page.goto(pair.url);
    await editor.fill(ask);
    await click("Use a document");
    await see(page.locator(".keep-question input")).toBeChecked();
    const notes=["Unselected paragraph 4315.",plan,rule];
    if(width===390)await field("Policy text").fill(notes.join("\n\n"));
    else await page.getByLabel("Policy file").setInputFiles({
      name:"plan.pdf",mimeType:"application/pdf",buffer:policyPdf([notes])
    });
    await see(field("Policy text")).toHaveValue(/Workshop/);
    await click("Choose paragraphs");
    for(const i of [2,1])await page.locator(".paragraphs input").nth(i).check();
    await page.locator(".ack input").check();
    await click("Use selected text");
    const original=ask+"\n"+plan+"\n\n"+rule;
    await see(editor).toHaveValue(original);
    await click("Review rule");
    const input=field("Lifetime benefits");
    await see(input).toHaveValue("",{timeout:1600});
    await see(confirm).toBeDisabled();
    await see(add).toBeDisabled();
    await see(page.getByRole("alert")).toContainText("Lifetime grants");
    await see(page.locator("[data-selected]")).toContainText(plan);
    await layout(page,"missing purchase");
    await scan(page,"missing purchase");
    for(const invalid of ["Workshop, Workshop","Workshop unless refunded","Workshop. Keep lifetime access.","workshop"]){
      await input.fill(invalid);
      await see(input).toHaveAttribute("aria-invalid","true");
      await see(add).toBeDisabled();
      await see(confirm).toBeDisabled();
    }
    await input.fill("Workshop");
    await see(add).toBeEnabled();
    await see(page.locator("[data-added-preview]")).toHaveText(life);
    if(width===390) await page.setViewportSize({width:360,height:800});
    await see(add).toBeInViewport({ratio:1,timeout:750});
    await scan(page,"preview one addition");
    if(width===390) await page.setViewportSize({width,height:844});
    expect(posts.map(s=>JSON.parse(s).text)).toEqual([original]);
    await add.press("Enter");
    await see(editor).toBeFocused();
    await see(editor).toHaveValue(original+"\n"+life);
    await see(page.locator(".selected-rule")).toContainText("Lines 3, 5");
    await see(page.locator(".selected-rule")).toContainText("added by you");
    await click("Undo replacement");
    await see(editor).toHaveValue(original);
    await see(page.locator(".selected-rule")).not.toContainText("added by you");
    await click("Review rule");
    await see(input).toHaveValue("");
    await input.fill("Workshop");
    await add.click();
    await click("Review rule");
    await see(page.locator("[data-asked]")).toHaveText(ask);
    await see(page.locator("[data-selected]")).toContainText(plan);
    await see(page.locator("[data-selected]")).not.toContainText(life);
    await see(page.locator("[data-added-list]")).toContainText(life);
    await see(field("Lifetime grants")).toHaveValue("Workshop");
    await see(field("Gold grants")).toHaveValue("Workshop, Office hours");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Office hours");
    await layout(page,"complete policy with a supplied list");
    await scan(page,"complete policy with a supplied list");
    await click("How this was read");
    const modal=page.getByRole("dialog");
    await see(modal.locator('[data-clause="grants"]').filter({hasText:life.slice(0,-1)})).toContainText("Added by you");
    await see(modal.locator('[data-clause="grants"]').filter({hasText:plan.slice(0,-1)})).not.toContainText("Added by you");
    await page.keyboard.press("Escape");
    await confirm.click();
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await see(page.locator("[data-focus-answer]")).toContainText("Office hours ends");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await click("See evidence");
    await see(modal).toContainText("Lines 3, 5");
    await see(modal).toContainText("Added by you");
    await see(modal).toContainText(life);
    await page.keyboard.press("Escape");
    await click("Edit rule");
    await click("Undo replacement");
    await see(editor).toHaveValue(original);
    await see(button("Undo replacement")).toHaveCount(0);
    expect(posts.join(" ")).not.toMatch(/4315|%PDF|plan\.pdf/);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},45000);

test("the plan list can be added to a quoted rule without altering the original or inventing a source",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:320,height:568}});
    page.setDefaultTimeout(4500);
    const {editor,field,click,add,confirm}=controls(page);
    const text=life+' When "Gold Plus" expires, remove only "Gold Plus" grants.';
    const addition='"Gold Plus" grants: Workshop, Chat.';
    await page.goto(pair.url);
    await editor.fill(text);
    await click("Review rule");
    const input=field("Gold Plus benefits");
    await see(input).toHaveValue("",{timeout:1600});
    await see(confirm).toBeDisabled();
    await input.fill("Workshop, Chat");
    await see(page.locator("[data-added-preview]")).toHaveText(addition);
    await layout(page,"quoted rule on narrow phone");
    await input.press("Enter");
    await see(editor).toHaveValue(text+"\n"+addition);
    await see(page.locator(".selected-rule")).toHaveCount(0);
    await click("Review rule");
    await see(page.locator("[data-added-list]")).toHaveCount(0);
    await see(field("Gold Plus grants")).toHaveValue("Workshop, Chat");
    await confirm.click();
    await page.getByRole("button",{name:/Gold Plus expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await click("Edit rule");
    await click("Undo replacement");
    await see(editor).toHaveValue(text);
    await editor.fill(text+" Unless a refund is pending.");
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("refund");
    await see(input).toHaveCount(0);
    await see(add).toHaveCount(0);
    await see(confirm).toBeDisabled();
  }finally{await browser.close();await pair.stop()}
});

test("a missing purchase cannot exceed the draft limit, introduce a new clause or resolve two possible labels",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(4500);
    const {editor,field,click,add,confirm}=controls(page);
    await page.goto(pair.url);
    const text=(rule+plan).padEnd(1200-life.length-1," ");
    await editor.fill(text);
    await click("Review rule");
    const input=field("Lifetime benefits");
    await see(input).toHaveValue("",{timeout:1600});
    for(const name of ["Workshops","Workshop. When Gold expires, remove only Gold grants.","Workshop, Chat"]){
      await input.fill(name);
      await see(input).toHaveAttribute("aria-invalid","true");
      await see(add).toBeDisabled();
      await see(confirm).toBeDisabled();
    }
    await see(page.locator("#list-issue")).toContainText("1,200");
    await input.fill("Workshop");
    await add.click();
    await see(editor).toHaveValue(text+"\n"+life);
    await click("Review rule");
    await see(confirm).toBeEnabled();
    await click("Edit rule");
    await editor.fill(ask+"\n"+plan+" "+rule);
    await click("Review rule");
    await input.fill("Access to Office hours");
    await see(page.locator("#list-issue")).toContainText("two benefit names");
    await see(add).toBeDisabled();
    await see(confirm).toBeDisabled();
    await input.fill("Workshop");
    await see(add).toBeEnabled();
    await click("Revise proposal");
    await see(editor).toHaveValue(ask+"\n"+plan+" "+rule);
  }finally{await browser.close();await pair.stop()}
});

test("an added plan list stays separate from a document without a question, then direct editing clears references",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(4500);
    const {editor,field,click,add,confirm}=controls(page);
    await page.goto(pair.url);
    await click("Use a document");
    await field("Policy text").fill(life+" "+rule);
    await click("Choose paragraphs");
    await field("Benefit to check").fill("Workshop");
    await click("Use selected text");
    await click("Review rule");
    const input=field("Gold benefits");
    await see(input).toHaveValue("",{timeout:1600});
    await input.fill("Workshop, Office hours");
    await add.click();
    const full=life+" "+rule+"\n"+plan;
    await see(editor).toHaveValue(full);
    await see(page.locator(".selected-rule")).toContainText("added by you");
    await click("Review rule");
    await see(page.locator("[data-added-list]")).toContainText(plan);
    await see(page.locator("[data-selected]")).toHaveText(life+" "+rule);
    await see(page.getByLabel("Benefit to check")).toHaveValue("Workshop");
    await see(confirm).toBeEnabled();
    await click("Edit rule");
    await editor.fill(full.replace("Office hours","Chat"));
    await see(page.locator(".selected-rule")).toHaveCount(0);
    await click("Review rule");
    await see(field("Gold grants")).toHaveValue("Workshop, Chat");
    await see(page.locator("[data-added-list], [data-selected], .selected-rule")).toHaveCount(0);
  }finally{await browser.close();await pair.stop()}
});
