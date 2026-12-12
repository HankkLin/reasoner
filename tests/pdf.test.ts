import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { release, versions } from "../scripts/release.ts";
import { expect as see, type Page } from "@playwright/test";
import { expect, test } from "vitest";
import { openBrowser, testPreview } from "./support.ts";
import { layout, scan } from "./accessibility.ts";
import { trackErrors } from "./journey.ts";
import { policyPdf } from "./pdf-cases.ts";

const policy=[
  "Lifetime grants: Studio.",
  "Gold grants: Studio, Coaching.",
  "When Gold expires, remove all Gold benefits.",
  "Keep lifetime access."
];
const file=(buffer:Buffer)=>({name:"terms.PDF",mimeType:"application/pdf",buffer});
const pick=(page:Page)=>page.getByLabel("Policy file");
const button=(page:Page,name:string)=>page.getByRole("button",{name,exact:true});

test.each([1280,390])("the PDF stays in this tab, and the user must compare the extracted wording at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    page.setDefaultTimeout(5000);
    const external:string[]=[],posted:string[]=[],workers:string[]=[],errors=trackErrors(page);
    await page.context().route("**/*",route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin!==pair.url || url.pathname.includes("/whop/")){
        external.push(url.origin);
        return route.abort();
      }
      if(request.method()!=="GET") posted.push(request.postData() ?? "");
      return route.continue();
    });
    page.on("worker",worker=>workers.push(worker.url()));
    const click=(name:string)=>button(page,name).click();
    await page.goto(pair.url);
    await click("Use a document");
    await see(page.getByRole("dialog")).toContainText("PDF",{timeout:1200});
    expect(workers).toEqual([]);
    const unselected="REFERENCE-OMITTED-5518";
    await pick(page).setInputFiles(file(policyPdf([[unselected,...policy.slice(0,2)],policy.slice(2)])));
    await see(page.getByRole("textbox",{name:"Policy text",exact:true})).toHaveValue([unselected,...policy].join("\n\n"));
    await see(page.getByRole("dialog")).toContainText("2 pages");
    await layout(page,"PDF extraction");
    await scan(page,"PDF extraction");
    expect(workers).toHaveLength(1);
    expect(new URL(workers[0]).origin).toBe(pair.url);
    await click("Choose paragraphs");
    const list=page.getByRole("group",{name:"Policy paragraphs"});
    await see(list.getByRole("checkbox")).toHaveCount(5);
    await see(list).toContainText("Page 2");
    await click("Select all");
    await see(button(page,"Use selected text")).toBeDisabled();
    await list.getByRole("checkbox").first().uncheck();
    await page.getByRole("checkbox",{name:/compared.*PDF/i}).check();
    await see(button(page,"Use selected text")).toBeEnabled();
    await layout(page,"PDF selection");
    await scan(page,"PDF selection");
    await click("Use selected text");
    await see(page.getByLabel("Proposed rule")).toHaveValue(policy.join("\n\n"));
    await see(page.locator(".selected-rule")).toContainText("PDF");
    expect(posted).toEqual([]);
    await click("Review rule");
    await see(page.getByRole("textbox",{name:"Gold grants"})).toHaveValue("Studio, Coaching");
    expect(posted.map(entry=>JSON.parse(entry))).toEqual([{domain:"membership",text:policy.join("\n\n")}]);
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    for(const body of posted) {
      expect(body).not.toContain(unselected);
      expect(body).not.toContain("%PDF");
      expect(body).not.toContain("terms.PDF");
    }
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
    const web=join(release(pair.root,versions(pair.root).current),"web");
    const notices=await readFile(join(web,"third-party.md"),"utf8");
    for(const dependency of ["react-dom","zod","pdfjs-dist","Apache License"]) expect(notices).toContain(dependency);
  }finally{await browser.close();await pair.stop()}
});

test("a missing page, unreadable PDF, oversized file or unsupported layout cannot fall back to a partial reading",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage();
    const errors=trackErrors(page);
    page.setDefaultTimeout(4500);
    await page.goto(pair.url);
    await button(page,"Use a document").click();
    const text=page.getByRole("textbox",{name:"Policy text",exact:true}), use=button(page,"Choose paragraphs");
    for(const [buffer,reason] of [
      [policyPdf([policy,[]]), "page 2"],
      [policyPdf(Array.from({length:21},()=>["Keep lifetime access."])), "20 pages"],
      [Buffer.alloc(4*1024*1024+1), "4 MB"],
      [Buffer.from("%PDF-1.7\nnot a readable file"),"read"],
      [policyPdf([[{text:"When Gold expires,",x:40,y:700},{text:"Except for trial members.",x:380,y:700}]]), "layout"],
      [policyPdf([[{text:"When Gold expires,",x:40,y:670},{text:"Except for trial members.",x:380,y:760}]]), "layout"]
    ] as const){
      await pick(page).setInputFiles(file(buffer));
      await see(page.getByRole("alert")).toContainText(reason);
      await see(use).toBeDisabled();
      await see(text).toHaveValue("");
    }
    await pick(page).setInputFiles(file(policyPdf([policy])));
    await see(use).toBeEnabled();
    await see(text).toHaveValue(policy.join("\n\n"));
    await button(page,"Try sample").click();
    await see(text).toHaveValue(/Membership handbook/);
    await use.click();
    await see(page.getByRole("dialog")).not.toContainText("Page 1");
    await see(page.getByRole("dialog")).not.toContainText("compared");
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

const badPolicy={name:"wrong.md",mimeType:"text/plain",buffer:Buffer.from([0xfe,0xff])};

test.each([[320,568],[844,390]])("a failed import restores a paste only by choice, retaining exceptions and the question at %i x %i",async(width,height)=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height}});
    const errors=trackErrors(page),sent:string[]=[];
    page.on("request",r=>{if(r.method()!=="GET")sent.push(r.postData()??"")});
    const click=(name:string)=>button(page,name).click();
    const text=page.getByRole("textbox",{name:"Policy text",exact:true});
    const restore=button(page,"Restore previous text");
    const choose=button(page,"Choose paragraphs");
    await page.goto(pair.url);
    const proposal=page.getByLabel("Proposed rule");
    const ask="Will I keep Studio when Gold expires?";
    await proposal.fill(ask);
    await click("Use a document");
    const keep=page.getByRole("checkbox",{name:/Keep my question/});
    await see(keep).toBeChecked();
    const pasted=policy.join("\n")+"\n\nUnless a refund is pending.";
    await text.fill(pasted);
    await pick(page).setInputFiles(badPolicy);
    await see(page.getByRole("alert")).toContainText("UTF-8");
    await see(choose).toBeDisabled();
    await see(text).toHaveValue("");
    await see(restore).toBeVisible({timeout:1200});
    await pick(page).setInputFiles(file(Buffer.from("Incomplete")));
    await see(page.getByRole("alert")).toContainText("PDF");
    await see(choose).toBeDisabled();
    await see(text).toHaveValue("");
    const visible=await restore.evaluate(el=>{
      const dialog=el.closest("dialog")!;
      const header=dialog.querySelector("header")!.getBoundingClientRect();
      const row=el.parentElement!.getBoundingClientRect();
      return row.top>=header.bottom-1 && row.bottom<=dialog.getBoundingClientRect().bottom+1;
    });
    expect(visible).toBe(true);
    await layout(page,"restore a pasted policy");
    await scan(page,"restore a pasted policy");
    await restore.press("Enter");
    await see(text).toBeFocused();
    await see(text).toHaveValue(pasted);
    const restored=await text.evaluate(el=>{
      const dialog=el.closest("dialog")!;
      const header=dialog.querySelector("header")!.getBoundingClientRect();
      const box=el.getBoundingClientRect();
      return box.top>=header.bottom-1 && box.bottom<=dialog.getBoundingClientRect().bottom+1 && el.scrollTop===0;
    });
    expect(restored).toBe(true);
    await see(restore).toHaveCount(0);
    await see(page.getByRole("alert")).toHaveCount(0);
    await see(keep).toBeChecked();
    await choose.click();
    await see(page.locator(".paragraphs input:checked")).toHaveCount(0);
    await page.locator(".paragraphs input").first().check();
    await see(page.getByRole("alert")).toContainText("condition that follows");
    await see(button(page,"Use selected text")).toBeDisabled();
    await click("Select all");
    await click("Use selected text");
    await see(proposal).toHaveValue(ask+"\n"+pasted);
    expect(sent).toEqual([]);
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("refund is pending");
    await see(button(page,"Confirm and replay")).toBeDisabled();
    expect(sent.join("")).not.toMatch(/wrong\.md|Incomplete/);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("restoring a PDF keeps its page references, resets acceptance and distinguishes edited text",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const click=(name:string)=>button(page,name).click();
    const text=page.getByRole("textbox",{name:"Policy text",exact:true});
    const restore=button(page,"Restore previous text");
    await page.goto(pair.url);
    await click("Use a document");
    await pick(page).setInputFiles(file(policyPdf([policy.slice(0,2),policy.slice(2)])));
    await see(text).toHaveValue(policy.join("\n\n"));
    await click("Choose paragraphs");
    await click("Select all");
    const check=page.getByRole("checkbox",{name:/compared.*PDF/i});
    await check.check();
    await page.getByLabel("Benefit to check").fill("Studio");
    await click("Edit text");
    await pick(page).setInputFiles(badPolicy);
    await see(restore).toBeVisible({timeout:1400});
    await restore.click();
    await see(text).toHaveValue(policy.join("\n\n"));
    await see(page.locator(".pdf-note")).toContainText("2 pages");
    await click("Choose paragraphs");
    await see(page.getByRole("dialog")).toContainText("Page 2");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Studio");
    await click("Select all");
    await see(check).not.toBeChecked();
    await see(button(page,"Use selected text")).toBeDisabled();
    await click("Edit text");
    const revised=policy.join("\n\n").replaceAll("Studio","Piano");
    await text.fill(revised);
    await pick(page).setInputFiles(badPolicy);
    await see(restore).toBeVisible();
    await restore.click();
    await see(text).toHaveValue(revised);
    await see(page.locator(".pdf-note")).toContainText("Edited PDF text");
    await click("Choose paragraphs");
    await see(page.getByRole("dialog")).not.toContainText("Page 2");
    await see(page.getByLabel("Benefit to check")).toHaveValue("");
    await click("Select all");
    await see(check).not.toBeChecked();
  }finally{await browser.close();await pair.stop()}
});

test("typing, successful replacement, sampling or closing removes a failed import's recovery option",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const text=page.getByRole("textbox",{name:"Policy text",exact:true});
    const restore=button(page,"Restore previous text");
    const open=()=>button(page,"Use a document").click();
    await page.goto(pair.url);
    await open();
    await pick(page).setInputFiles(badPolicy);
    await see(page.getByRole("alert")).toContainText("UTF-8");
    await see(restore).toHaveCount(0);
    for(const step of ["type","file","sample","close"]){
      await text.fill("Prior draft · "+step);
      await pick(page).setInputFiles(badPolicy);
      await see(restore).toBeVisible({timeout:1200});
      if(step==="type") await text.fill("Newer wording");
      if(step==="file") await pick(page).setInputFiles({...badPolicy,buffer:Buffer.from("Imported text")});
      if(step==="sample") await button(page,"Try sample").click();
      if(step==="close"){await page.keyboard.press("Escape");await open()}
      await see(text).toHaveValue(step==="type"?"Newer wording":step==="file"?"Imported text":step==="sample"?/Membership handbook/:"");
      await see(restore).toHaveCount(0);
      await see(page.getByRole("alert")).toHaveCount(0);
    }
    expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length])).toEqual([0,0]);
  }finally{await browser.close();await pair.stop()}
});

test("wrapped rules join locally, a following PDF exception still blocks review and edited text loses page references",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:360,height:740}});
    page.setDefaultTimeout(5000);
    const click=(name:string)=>button(page,name).click();
    await page.goto(pair.url);
    await click("Use a document");
    const text=page.getByRole("textbox",{name:"Policy text",exact:true});
    await pick(page).setInputFiles(file(policyPdf([[
      {text:"When Gold expires, remove all",x:40,y:710},
      {text:"Gold benefits.",x:40,y:696}
    ],["Unless the request is pending."]])));
    await see(text).toHaveValue(policy[2]+"\n\nUnless the request is pending.");
    await click("Choose paragraphs");
    await page.getByRole("group",{name:"Policy paragraphs"}).getByRole("checkbox").first().check();
    await see(page.getByRole("alert")).toContainText("condition that follows");
    await page.getByRole("checkbox",{name:/compared.*PDF/i}).check();
    await see(button(page,"Use selected text")).toBeDisabled();
    await click("Edit text");
    await text.fill(policy[2]+"\n\nUnless a refund is pending.");
    await click("Choose paragraphs");
    await see(page.getByRole("dialog")).not.toContainText("Page 1");
    await click("Select all");
    await page.getByRole("checkbox",{name:/compared.*PDF/i}).check();
    await click("Use selected text");
    await see(page.locator(".selected-rule")).not.toContainText("Page 1");
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("Unless a refund is pending");
    await see(button(page,"Confirm and replay")).toBeDisabled();
  }finally{await browser.close();await pair.stop()}
});

test("a delayed PDF worker cannot overwrite a newer paste or a reopened dialog",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage();
    page.setDefaultTimeout(4500);
    const click=(name:string)=>button(page,name).click();
    const context=page.context();
    await page.goto(pair.url);
    const text=page.getByRole("textbox",{name:"Policy text",exact:true});
    for(const mode of ["edit","close"]){
      await click("Use a document");
      let release!:()=>void,start!:()=>void;
      const holding=new Promise<void>(resolve=>{release=resolve});
      const waiting=new Promise<void>(resolve=>{start=resolve});
      await context.route(/\/assets\/pdf\.worker[^/]*\.js$/,async route=>{
        start();
        await holding;
        await route.continue().catch(()=>{});
      },{times:1});

      await pick(page).setInputFiles(file(policyPdf([["Obsolete file.",...policy]])));
      await waiting;
      if(mode==="edit") await text.fill("Newer text.");
      else {
        await page.keyboard.press("Escape");
        await click("Use a document");
      }
      release();
      await expect.poll(()=>page.workers().length,{timeout:3000}).toBe(0);
      await see(text).toHaveValue(mode==="edit" ? "Newer text." : "");
      await see(page.locator(".pdf-note")).toHaveCount(0);
      await see(page.getByRole("alert")).toHaveCount(0);
      await page.keyboard.press("Escape");
    }
  }finally{await browser.close();await pair.stop()}
},20000);

test("a temporary file error retries the same PDF and keeps every page and exception",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const errors=trackErrors(page),sent:string[]=[];
    page.on("request",r=>{if(r.method()!=="GET")sent.push(r.postData() ?? "")});
    await page.addInitScript(()=>{
      const read=File.prototype.arrayBuffer;
      let calls=0;
      File.prototype.arrayBuffer=async function(){
        document.documentElement.dataset.attempts=String(++calls);
        if(calls<=2) throw new DOMException("Transient error","NotFoundError");
        return read.call(this);
      };
    });
    await page.goto(pair.url);
    await button(page,"Use a document").click();
    const exception="Unless a refund is pending.";
    await pick(page).setInputFiles(file(policyPdf([policy,[exception]])));
    await see(page.getByRole("textbox",{name:"Policy text",exact:true})).toHaveValue([...policy,exception].join("\n\n"));
    await see(page.locator("html")).toHaveAttribute("data-attempts","3");
    await see(page.locator(".pdf-note")).toContainText("2 pages");
    expect(sent).toEqual([]);
    await button(page,"Choose paragraphs").click();
    await button(page,"Select all").click();
    await page.getByRole("checkbox",{name:/compared.*PDF/}).check();
    await button(page,"Use selected text").click();
    await button(page,"Review rule").click();
    await see(page.getByRole("alert")).toContainText("refund is pending");
    await see(button(page,"Confirm and replay")).toBeDisabled();
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});
