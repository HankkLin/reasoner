import { expect,test } from "vitest";
import { expect as see, type Page } from "@playwright/test";
import { openBrowser, testPreview } from "./support.ts";
import { layout,scan } from "./accessibility.ts";
import { trackErrors } from "./journey.ts";
import { policyPdf } from "./pdf-cases.ts";

const ask="Will I lose access to Workshop when Gold expires?";
const policy=[
  "Lifetime grants: Workshop.",
  "Gold grants: Workshop, Office hours.",
  "When Gold expires, remove all Gold benefits."
];
const privateText="Unselected note 40713.";
const tools=(page:Page)=>{
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  const field=(name:string)=>page.getByRole("textbox",{name,exact:true});
  return {button,field,click:(name:string)=>button(name).click(),editor:field("Proposed rule"),
    keep:page.getByRole("checkbox",{name:/Keep my question/i}),
    apply:button("Use selected text"),confirm:button("Confirm and replay")};
};

test("returning to the same policy remembers paragraph choices but always needs a fresh acknowledgment",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const {click,field,editor,keep,apply}=tools(page);
    const errors=trackErrors(page),posts:string[]=[];
    page.on("request",r=>{if(r.method()==="POST")posts.push(r.postData()??"")});
    await page.goto(pair.url);
    await editor.fill(ask);
    await click("Use a document");
    const text=[privateText,...policy,"Keep lifetime access.","A second private note."].join("\n\n");
    const source=field("Policy text"),checks=page.locator(".paragraphs input"),ack=page.locator(".ack input");
    await source.fill(text);
    await click("Choose paragraphs");
    for(const i of [4,1,3,2])await checks.nth(i).check();
    await ack.check();
    await see(apply).toBeEnabled();
    await click("Edit text");
    await see(source).toHaveValue(text);
    await click("Choose paragraphs");
    await see(keep).toBeChecked();
    await see(page.locator(".paragraphs input:checked")).toHaveCount(4,{timeout:1200});
    await see(checks.first()).not.toBeChecked();
    await see(checks.last()).not.toBeChecked();
    await see(ack).not.toBeChecked();
    await see(apply).toBeDisabled();
    await ack.check();
    await click("Edit text");
    await source.fill(text.replace("Keep lifetime access.","Unless a refund is pending."));
    await click("Choose paragraphs");
    await see(page.locator(".paragraphs input:checked")).toHaveCount(0);
    await see(apply).toBeDisabled();
    await checks.nth(3).check();
    await see(page.getByRole("alert")).toContainText("condition that follows");
    await ack.check();
    await see(apply).toBeDisabled();
    expect(posts).toEqual([]);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("changing whether to include a question never carries over a different acknowledgment",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage();
    const {click,editor,keep,apply}=tools(page);
    await page.goto(pair.url);
    await editor.fill(ask);
    await click("Use a document");
    await page.getByLabel("Policy file").setInputFiles({
      name:"sample.pdf",mimeType:"application/pdf",buffer:policyPdf([[privateText,...policy]])
    });
    await click("Choose paragraphs");
    const checks=page.locator(".paragraphs input"),ack=page.locator(".ack input");
    for(const i of [2,3,1])await checks.nth(i).check();
    await ack.check();
    await keep.uncheck();
    await see(ack).not.toBeChecked({timeout:1000});
    await see(apply).toBeDisabled();
    await see(page.locator(".ack")).toContainText("Only selected text");
    await ack.check();
    await keep.check();
    await see(ack).not.toBeChecked();
    await see(apply).toBeDisabled();
    await see(page.locator(".ack")).toContainText("my question");
    await see(page.locator(".paragraphs input:checked")).toHaveCount(3);
    await ack.check();
    await apply.click();
    await see(editor).toHaveValue(ask+"\n"+policy.join("\n\n"));
  }finally{await browser.close();await pair.stop()}
});

test("the reader can clear a one-paragraph selection without an automatic recheck on return",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage();
    const {click,field,apply}=tools(page);
    await page.goto(pair.url);
    await click("Use a document");
    await field("Policy text").fill(policy.join("\n"));
    await click("Choose paragraphs");
    await click("Clear selection");
    await click("Edit text");
    await click("Choose paragraphs");
    await see(page.locator(".paragraphs input")).not.toBeChecked({timeout:1000});
    await see(apply).toBeDisabled();
    await click("Edit text");
    await click("Try sample");
    await click("Choose paragraphs");
    await see(page.locator(".paragraphs input:checked")).toHaveCount(0);
  }finally{await browser.close();await pair.stop()}
});

test.each([1280,390])("a question and selected policy travel together through repair at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    const {button,click,field,editor,keep,apply,confirm}=tools(page);
    page.setDefaultTimeout(4600);
    const errors=trackErrors(page),posts:string[]=[];
    await page.route("**/*",r=>{
      const req=r.request();
      if(new URL(req.url()).origin!==pair.url){errors.push("outbound request");return r.abort()}
      if(req.method()==="POST") posts.push(req.postData()!);
      return r.continue();
    });
    await page.goto(pair.url);
    await editor.fill(ask);
    const fromReview=width===390;
    const doc=button("Use a document");
    if(fromReview){
      await click("Review rule");
      await see(button("Add missing details")).toBeEnabled();
      await see(doc).toBeVisible({timeout:1200});
      await layout(page,"two ways to complete a question");
    }
    await doc.press("Enter");
    await see(keep).toBeChecked({timeout:1400});
    await page.keyboard.press("Escape");
    await see(doc).toBeFocused();
    await doc.press("Enter");
    const lines=[privateText,...policy];
    if(fromReview) await field("Policy text").fill(lines.join("\n\n"));
    else await page.getByLabel("Policy file").setInputFiles({
      name:"private-40713.pdf",mimeType:"application/pdf",buffer:policyPdf([lines])
    });
    await see(field("Policy text")).toHaveValue(/Workshop/);
    await click("Choose paragraphs");
    await see(keep).toBeChecked();
    await see(page.getByRole("dialog")).toContainText(ask);
    await see(field("Benefit to check")).toHaveCount(0);
    for(const index of [3,1,2]) await page.locator(".paragraphs input").nth(index).check();
    await see(apply).toBeDisabled();
    await page.locator(".ack input").check();
    await see(apply).toBeEnabled();
    await layout(page,"question and chosen paragraphs");
    await scan(page,"question and chosen paragraphs");
    await apply.click();
    const combined=ask+"\n"+policy.join("\n\n");
    await see(editor).toBeFocused();
    await see(editor).toHaveValue(combined);
    const reference=page.locator(".selected-rule");
    await see(reference).toContainText(/question/i);
    await see(reference).toContainText("Lines 3, 5, 7");
    if(!fromReview) await see(reference).toContainText("PDF");
    expect(posts.map(body=>JSON.parse(body).text)).toEqual(fromReview?[ask]:[]);
    await click("Review rule");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Workshop");
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    if(width===1280) await see(confirm).toBeInViewport({ratio:1,timeout:950});
    await see(page.locator("[data-asked]")).toHaveText(ask,{timeout:950});
    await see(page.locator("[data-selected]")).toContainText("Gold grants: Workshop");
    await see(page.locator("[data-selected]")).not.toContainText(ask);
    await layout(page,"question beside the policy");
    await scan(page,"question beside the policy");
    await click("How this was read");
    await see(page.locator("[data-clause=question]")).toContainText(ask);
    await page.keyboard.press("Escape");
    await confirm.click();
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-focus-answer]")).toContainText("Workshop is lost");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await see(page.locator("[data-focus-answer]")).toContainText("Workshop stays");
    await click("See evidence");
    await see(page.getByRole("dialog")).toContainText(/your question/i);
    await see(page.getByRole("dialog")).toContainText("Lines 3, 5, 7");
    await page.keyboard.press("Escape");
    await click("Edit rule");
    await click("Undo replacement");
    await see(editor).toHaveValue(ask);
    await see(reference).toHaveCount(0);
    expect(JSON.parse(posts[fromReview?1:0]).text).toBe(combined);
    expect(posts.join(" ")).not.toMatch(/40713|%PDF/);
    expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length])).toEqual([0,0]);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("a document cannot silently switch the plan, omit an exception or answer two questions",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:320,height:568}});
    const {click,field,editor,keep,confirm,apply}=tools(page);
    const errors=trackErrors(page),requests:string[]=[];
    page.setDefaultTimeout(4600);
    page.on("request",r=>{if(r.method()==="POST")requests.push(r.url().split("/").at(-1)!)});
    await page.goto(pair.url);
    await editor.fill(ask);
    const text=policy.join("\n");
    for(const [source,issue] of [
      [text.replaceAll("Gold","Silver"),"Silver"],
      [text+"\n\nUnless a refund is pending.","refund"],
      [text+"\nWill Office hours stay after Gold ends?","one question"]
    ]){
      await click("Use a document");
      await field("Policy text").fill(source);
      await click("Choose paragraphs");
      if(issue==="refund"){
        const boxes=page.locator(".paragraphs input");
        await boxes.first().check();
        await page.locator(".ack input").check();
        await see(page.getByRole("alert")).toContainText("condition");
        await see(apply).toBeDisabled();
        await boxes.last().check();
      }
      await apply.click();
      await see(editor).toHaveValue(ask+"\n"+source,{timeout:1200});
      await click("Review rule");
      await see(page.getByRole("alert")).toContainText(issue);
      await see(confirm).toBeDisabled();
      await click("Revise proposal");
      await click("Undo replacement");
      await see(editor).toHaveValue(ask);
    }
    expect(requests).toEqual(["parse","parse","parse"]);
    await click("Use a document");
    await field("Policy text").fill(text);
    await click("Choose paragraphs");
    await keep.uncheck();
    await field("Benefit to check").fill("Office hours");
    await keep.check();
    await see(field("Benefit to check")).toHaveCount(0);
    await layout(page,"small screen question choice");
    await keep.uncheck();
    await see(field("Benefit to check")).toHaveValue("Office hours");
    await apply.click();
    await see(editor).toHaveValue(text);
    await see(page.locator(".selected-rule")).not.toContainText("question");
    await click("Review rule");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Office hours");
    await confirm.click();
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-focus-answer]")).toContainText("Office hours ends");
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("the combined limit counts the question and separator and never clips a condition",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage();
    const {click,field,editor,keep,apply}=tools(page);
    page.setDefaultTimeout(4200);
    await page.goto(pair.url);
    const text=policy.join("\n");
    const extra="Keep lifetime access.";
    const limit=text.padEnd(1200-ask.length-1-extra.length)+" "+extra;
    expect((ask+"\n"+limit).length).toBe(1201);
    await editor.fill(ask);
    await click("Use a document");
    await field("Policy text").fill(limit);
    await click("Choose paragraphs");
    await see(apply).toBeDisabled({timeout:1000});
    await see(page.getByRole("alert")).toContainText(/question.*1,200/i);
    await keep.uncheck();
    await see(apply).toBeEnabled();
    await keep.check();
    await see(apply).toBeDisabled();
    await page.keyboard.press("Escape");
    await see(editor).toHaveValue(ask);
    await click("Use a document");
    await field("Policy text").fill(limit.replace("  "," "));
    await click("Choose paragraphs");
    await apply.click();
    expect(await editor.inputValue()).toHaveLength(1200);
    expect((await editor.inputValue()).endsWith(extra)).toBe(true);
    await click("Undo replacement");
    for(const value of [ask+" Unless a refund is pending.","If the invoice is paid, "+ask,ask+" "+ask,text+"\n"+ask]){
      await editor.fill(value);
      await click("Use a document");
      await field("Policy text").fill(text);
      await click("Choose paragraphs");
      await see(keep).toHaveCount(0);
      await page.keyboard.press("Escape");
      await see(editor).toHaveValue(value);
    }
  }finally{await browser.close();await pair.stop()}
});

test.each(["document","question","both"])("a rule with no purchase lists cannot borrow example facts · %s",async mode=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:mode==="both"?390:1280,height:mode==="both"?844:720}});
    const {button,click,field,editor,confirm}=tools(page);
    const errors=trackErrors(page),sent:string[]=[];
    page.on("request",r=>{if(r.method()==="POST")sent.push(r.url().split("/").at(-1)!)});
    page.setDefaultTimeout(4800);
    const expiry="When Gold expires, remove only Gold grants.";
    const prompt="Will I keep Course when Gold expires?";
    const life=field("Lifetime grants"),plan=field("Gold grants");
    const modal=page.getByRole("dialog");
    await page.goto(pair.url);
    // Start with the same plan name. A previous focus must not turn the
    // example purchases into evidence for an imported or written question.
    await editor.fill(expiry);
    await click("Review rule");
    await see(confirm).toBeEnabled();
    await see(life).toHaveValue("Course");
    await page.getByLabel("Benefit to check").selectOption("Course");
    await click("Edit rule");
    if(mode==="question"){
      await editor.fill(prompt+"\n"+expiry);
    }else{
      if(mode==="both")await editor.fill(prompt);
      await click("Use a document");
      await field("Policy text").fill(expiry);
      await click("Choose paragraphs");
      await click("Use selected text");
    }
    await click("Review rule");
    await see(life).toHaveValue("",{timeout:1300});
    await see(plan).toHaveValue("");
    await see(confirm).toBeDisabled();
    await see(page.locator(".confirm-grid")).toContainText("no benefit lists");
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await click("How this was read");
    await see(modal).toContainText("no benefit lists");
    await see(modal).not.toContainText("Sample benefits");
    await page.keyboard.press("Escape");
    await life.fill("Course");
    await see(confirm).toBeDisabled();
    await click("Edit rule");
    await click("Review rule");
    await see(life).toHaveValue("Course");
    await see(plan).toHaveValue("");
    await see(confirm).toBeDisabled();
    await layout(page,"partially entered benefits");
    if(mode==="both") await scan(page,"partially entered benefits");
    await plan.fill("Course, Chat");
    await see(confirm).toBeEnabled();
    await click("How this was read");
    await see(modal.locator("[data-overrides]")).toContainText("Lifetime grants Course.");
    await see(modal.locator("[data-overrides]")).toContainText("Gold grants Course, Chat.");
    await page.keyboard.press("Escape");
    await click("Edit rule");
    await click("Review rule");
    await see(life).toHaveValue("Course");
    await see(plan).toHaveValue("Course, Chat");
    expect(sent).toEqual(["parse","parse","parse","parse"]);
    await confirm.click();
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    if(mode!=="document") await see(page.locator("[data-focus-answer]")).toContainText("Course stays");
    await click("See evidence");
    await see(modal).toContainText("Lifetime grants Course.");
    await see(modal).toContainText("Gold grants Course, Chat.");
    await page.keyboard.press("Escape");
    await click("Edit rule");
    await click("Reset");
    await click("Review rule");
    await see(button("Confirm and replay")).toBeEnabled();
    await see(page.locator(".confirm-grid")).toContainText("sample benefits");
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("the default replay says where the sample benefits came from before confirmation",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const {click,field,confirm}=tools(page);
    await page.goto(pair.url);
    await click("Review rule");
    await see(field("Lifetime grants")).toHaveValue("Course");
    await see(page.locator(".confirm-grid")).toContainText("sample benefits",{timeout:1000});
    await see(confirm).toBeInViewport({ratio:1});
    await confirm.click();
    await page.getByRole("button",{name:/Pro expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
  }finally{await browser.close();await pair.stop()}
});

test("the PDF action stays visible with a question on phones and presentation screens",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const {button,click,editor,keep}=tools(page);
    const question="Will I keep access to Office hours when Gold expires?";
    await page.goto(pair.url);
    await editor.fill(question);
    await click("Use a document");
    await see(keep).toBeChecked();
    await page.getByLabel("Policy file").setInputFiles({
      name:"sample.pdf",mimeType:"application/pdf",buffer:policyPdf([policy])
    });
    await see(page.locator(".pdf-note")).toContainText("1 page");
    const next=button("Choose paragraphs");
    await see(next).toBeEnabled();
    for(const [width,height] of [[1280,720],[1366,768],[1440,900],[390,844],[1024,768]]){
      await page.setViewportSize({width,height});
      const bottom=await next.evaluate(b=>{
        const dialog=b.closest("dialog")!.getBoundingClientRect();
        return Math.ceil(b.getBoundingClientRect().bottom-Math.min(innerHeight,dialog.bottom));
      });
      expect.soft(bottom,width+"×"+height+" pixels clipped").toBeLessThanOrEqual(0);
    }
    await tools(page).field("Policy text").focus({timeout:2500});
    await page.keyboard.press("Tab");
    await see(next).toBeFocused();
    await page.keyboard.press("Enter");
    await see(button("Use selected text")).toBeVisible();
    await see(keep).toBeChecked();
    await page.keyboard.press("Escape");
    await see(editor).toHaveValue(question);
    await see(button("Use a document")).toBeFocused();
  }finally{await browser.close();await pair.stop()}
});
