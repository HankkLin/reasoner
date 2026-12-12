import { expect,test } from "vitest";
import { expect as see, type Page } from "@playwright/test";
import { openBrowser, testPreview } from "./support.ts";
import { scan, layout } from "./accessibility.ts";
import { trackErrors } from "./journey.ts";
import { paragraphs, startsCondition, readDocument, readPolicy, byteLimit } from "../client/document.ts";

const clause="Lifetime grants: Webinar.\nGold grants: Webinar, Office hours.\nWhen Gold expires, remove all Gold benefits.\nKeep lifetime access.";
const pageText="Unrelated example 804164.\n\n"+clause+"\n\nAnother example 124388.";
const file=(name:string,text:string|number[])=>({name,buffer:typeof text==="string"?Buffer.from(text):Buffer.from(text),mimeType:"text/plain"});
const button=(page:Page,name:string)=>page.getByRole("button",{name,exact:true});
const control=(page:Page,name:string)=>page.getByRole("textbox",{name,exact:true});

test("undoing a replacement never collapses a newer selection before the next paste",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage();
    const errors=trackErrors(page);
    const editor=control(page,"Proposed rule");
    const question="Will Webinar stay when Gold expires?";
    await page.goto(pair.url);
    await editor.fill(question);
    await button(page,"Use a document").click();
    await control(page,"Policy text").fill(clause);
    await button(page,"Choose paragraphs").click();
    await button(page,"Use selected text").click();
    await see(editor).toHaveValue(question+"\n"+clause);
    await see(editor).toBeFocused();
    const undo=button(page,"Undo replacement");
    // Model Select All as soon as the replacement has been undone, before
    // the next animation frame. This is the gap between select and paste.
    await undo.evaluate(el=>{
      const observer=new MutationObserver(()=>{
        if(el.isConnected) return;
        observer.disconnect();
        const field=document.querySelector<HTMLTextAreaElement>("#proposed")!;
        field.focus();
        field.select();
      });
      observer.observe(document.body,{childList:true,subtree:true});
    });
    await undo.press("Enter");
    await see(editor).toHaveValue(question);
    await page.evaluate(()=>new Promise<void>(end=>requestAnimationFrame(()=>requestAnimationFrame(()=>end()))));
    const replacement=question+" Unless a refund is pending.";
    await page.keyboard.insertText(replacement);
    await see(editor).toHaveValue(replacement,{timeout:1000});
    await button(page,"Review rule").click();
    await see(button(page,"Confirm and replay")).toBeDisabled();
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("paragraphs preserve complete clauses and source line numbers across different line endings",()=>{
  const body="\ufeff\n  \n  Heading  \n\n"+clause+"\nUnless the purchase is refunded.\n\n";
  for(const separator of ["\n","\r\n","\r"]) {
    expect(paragraphs(body.replaceAll("\n",separator))).toEqual([
      {start:3,end:3,text:"Heading"},{start:5,end:9,text:clause+"\nUnless the purchase is refunded."}
    ]);
  }
  for(const invalid of ["", "  \n", "a".repeat(byteLimit+1), "文".repeat(Math.floor(byteLimit/3)+1), "x\u0000", "\u202ex", "\ud800", "p\n\n".repeat(201)])
    expect(()=>paragraphs(invalid)).toThrow();
  expect(paragraphs("x".repeat(byteLimit))[0].text.length).toBe(byteLimit);
});

test("continuation detection stays anchored to the next paragraph",()=>{
  for(const s of ["Unless a refund...", "# Exceptions", "2. **Except** for", "> If paid", "- Exception:", "However, ...", "* Only if..."])
    expect(startsCondition(s),s).toBe(true);
  for(const s of ["Notebook", "Exceptional support", "Unrelated if about another product", "Ifounder", "Membership benefits"])
    expect(startsCondition(s),s).toBe(false);
});

test("the picker accepts limited UTF-8 text and Markdown and fails closed on malformed or oversized files",async()=>{
  const read=(name:string,bytes:Uint8Array<ArrayBuffer>)=>readDocument(new File([bytes],name));
  const encode=(s:string)=>new TextEncoder().encode(s);
  for(const ext of ["txt","md","TXT","Md"]) expect(await read("source."+ext,encode(pageText))).toBe(pageText);
  for(const [name,bytes] of [["input.pdf",encode(pageText)],["input.txt.exe",encode(pageText)],["notes.txt",new Uint8Array([0xff,0xfe,0])],
    ["empty.txt",encode("")],["dump.md",encode("x".repeat(byteLimit+1))]] as const)
    await expect(read(name,bytes)).rejects.toThrow();
});

test.each(["policy.txt","policy.md","policy.pdf"])("a transient missing file can recover the whole local selection · %s",async name=>{
  const pdf=name.endsWith(".pdf");
  const original=pdf ? "not a PDF" : clause+"\nUnless a refund is pending.";
  const source=new File([original],name);
  let attempts=0;
  const read=source.arrayBuffer.bind(source);
  source.arrayBuffer=async()=>{
    if(++attempts<=2) throw new DOMException("Temporary file error","NotFoundError");
    return read();
  };
  const result=readPolicy(source,new AbortController().signal);
  if(pdf) await expect(result).rejects.toThrow("doesn’t look like a PDF");
  else expect((await result).text).toBe(original);
  expect(attempts).toBe(3);
});

test("local read failures stay distinct from invalid encoding and never use partial bytes",async()=>{
  for(const [name,problem] of [
    ["terms.pdf","NotFoundError"],["terms.md","NotFoundError"],["terms.txt","NotAllowedError"],
    ["terms.pdf","SecurityError"],["terms.md","NotReadableError"],["terms.txt","short"]
  ]){
    const source=new File(["When Gold expires, remove all benefits. Unless a refund is pending."],name);
    let attempts=0;
    source.arrayBuffer=async()=>{
      attempts++;
      if(problem==="short")return new TextEncoder().encode("When Gold expires, remove all benefits.").buffer;
      throw new DOMException("Private browser detail",problem);
    };
    await expect(readPolicy(source,new AbortController().signal)).rejects.toThrow(/open the file again or paste/i);
    if(problem==="NotFoundError") {
      expect(attempts).toBeGreaterThan(1);
      expect(attempts).toBeLessThanOrEqual(12);
    } else expect(attempts).toBe(1);
  }
  const bytes=new File([new Uint8Array([0xff])],"invalid.txt");
  await expect(readDocument(bytes)).rejects.toThrow("UTF-8");
});

test("replacing a policy cancels a retry before another read can start",async()=>{
  const source=new File([clause],"selection.md");
  const request=new AbortController();
  let attempts=0;
  source.arrayBuffer=async()=>{
    attempts++;
    request.abort();
    throw new DOMException("Temporary file error","NotFoundError");
  };
  await expect(readPolicy(source,request.signal)).rejects.toMatchObject({name:"AbortError"});
  await expect(readPolicy(source,request.signal)).rejects.toMatchObject({name:"AbortError"});
  expect(attempts).toBe(1);
});

test.each([1280,390])("only chosen paragraphs reach the local checker, with an answer about one benefit at %dpx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    const sent:{path:string;data:string}[]=[];
    const errors=trackErrors(page);
    await page.route("**/*",async route=>{
      const req=route.request();
      if(new URL(req.url()).origin!==pair.url){errors.push("unexpected outbound request");return route.abort();}
      if(req.method()==="POST") sent.push({path:req.url().split("/").at(-1)!,data:req.postData()!});
      return route.continue();
    });
    page.setDefaultTimeout(4000);
    const click=(label:string)=>button(page,label).click();
    const modal=page.getByRole("dialog");
    const rule=control(page,"Proposed rule");
    await page.goto(pair.url);
    await rule.fill("My original draft");
    const launch=button(page,"Use a document");
    await launch.focus();
    await page.keyboard.press("Enter");
    await see(modal).toContainText("on this device");
    await layout(page,"document entry");
    await scan(page,"document entry");
    if(width===390) await control(page,"Policy text").fill(pageText);
    else await modal.locator('input[type="file"]').setInputFiles(file("private-file-739.md",pageText));
    await see(control(page,"Policy text")).toHaveValue(pageText);
    await click("Choose paragraphs");
    const use=button(page,"Use selected text");
    await see(use).toBeDisabled();
    await page.getByRole("checkbox",{name:/Lines 3–6/}).check();
    await see(use).toBeDisabled();
    await page.getByRole("checkbox",{name:/included all relevant conditions/i}).check();
    await control(page,"Benefit to check").fill("Webinar");
    await see(modal).toContainText("Will Webinar stay");
    await see(use).toBeInViewport({ratio:1,timeout:750});
    await layout(page,"paragraphs and focus");
    await scan(page,"paragraphs and focus");
    await click("Use selected text");
    await see(rule).toHaveValue(clause);
    await see(rule).toBeFocused();
    expect.soft(await rule.evaluate(el=>el.scrollTop)).toBe(0);
    expect.soft(await rule.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1);
    await see(page.getByRole("heading",{level:1})).toContainText("Will Webinar stay");
    await layout(page,"selected policy");
    await see(page.locator("main")).toContainText("Lines 3–6");
    expect(sent).toEqual([]);
    await click("Review rule");
    await see(page.getByLabel("Gold grants",{exact:true})).toHaveValue("Webinar, Office hours");
    await see(page.locator("main")).toContainText("Will Webinar stay");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-focus-answer]")).toContainText("Webinar is lost");
    await layout(page,"focused conflict");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await see(page.locator("[data-focus-answer]")).toContainText("Webinar stays");
    await scan(page,"focus answer");
    await click("See evidence");
    await see(modal).toContainText("Lines 3–6");
    await see(modal).toContainText("selected text");
    await page.keyboard.press("Escape");
    await click("Undo repair");
    await see(page.locator("[data-focus-answer]")).toContainText("Webinar is lost");
    expect(sent.map(r=>r.path)).toEqual(["parse","analyze","repair","repair"]);
    expect(JSON.parse(sent[0].data).text).toBe(clause);
    expect(JSON.stringify(sent)).not.toMatch(/804164|124388|private-file/);
    expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length])).toEqual([0,0]);
    await click("Edit rule");
    await rule.fill("When Silver ends, remove its benefits.");
    await see(page.locator("main")).not.toContainText("Lines 3–6");
    await see(page.locator("main")).not.toContainText("Will Webinar stay");
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},90_000);

test("invalid files, canceled selections and unmodeled conditions cannot become a confirmed result",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:360,height:720}});
    page.setDefaultTimeout(5000);
    const click=(name:string)=>button(page,name).click();
    await page.goto(pair.url);
    const draft=control(page,"Proposed rule");
    const initial=await draft.inputValue();
    await click("Use a document");
    await click("Try sample");
    await click("Choose paragraphs");
    await click("Edit text");
    const uploader=page.getByRole("dialog").locator('input[type="file"]');
    for(const bad of [file("oops.pdf",clause),file("notes.md",[0xff,0xff]),file("long.txt","X".repeat(byteLimit+1))]){
      await uploader.setInputFiles(bad);
      await see(page.getByRole("alert")).toBeVisible();
      await see(button(page,"Choose paragraphs")).toBeDisabled();
    }
    await control(page,"Policy text").fill("a".repeat(1201));
    await click("Choose paragraphs");
    await see(page.getByRole("dialog")).toContainText("1,200");
    await see(button(page,"Use selected text")).toBeDisabled();
    await page.keyboard.press("Escape");
    await see(draft).toHaveValue(initial);
    await see(button(page,"Use a document")).toBeFocused();
    await click("Use a document");
    await see(control(page,"Policy text")).toHaveValue("");
    const full=clause+"\nUnless the purchase was refunded.";
    await control(page,"Policy text").fill(full);
    await click("Choose paragraphs");
    await see(page.getByRole("dialog")).toContainText("Unless the purchase was refunded");
    await click("Use selected text");
    await see(draft).toHaveValue(full);
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("Unless the purchase was refunded");
    await see(button(page,"Confirm and replay")).toBeDisabled();
    await see(page.locator("[data-verdict]")).toHaveCount(0);
  }finally{await browser.close();await pair.stop()}
});

test("a named benefit must be supplied in the facts and can end without breaking the general guarantee",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage();
    page.setDefaultTimeout(5000);
    const click=(name:string)=>button(page,name).click();
    await page.goto(pair.url);
    await click("Use a document");
    await control(page,"Policy text").fill(clause);
    await click("Choose paragraphs");
    await control(page,"Benefit to check").fill("Workshop");
    await click("Use selected text");
    await click("Examples");
    await page.getByRole("button",{name:/Graduation plan/}).click();
    await click("Examples");
    await page.getByRole("button",{name:/Membership access/}).click();
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("Workshop");
    await see(button(page,"Confirm and replay")).toBeDisabled();
    await page.getByLabel("Gold grants",{exact:true}).fill("Workshop");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-focus-answer]")).toContainText("Workshop ends with Gold");
    await see(page.locator("[data-verdict]")).toHaveText("Possible");
    await click("Edit rule");
    await click("Reset");
    await see(page.locator("main")).not.toContainText("Workshop");
    await see(page.locator("main")).not.toContainText("Lines 1–4");
  }finally{await browser.close();await pair.stop()}
});

test("unselected exceptions and changed selections require another review",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(4000);
    const click=(name:string)=>button(page,name).click();
    await page.goto(pair.url);
    await click("Use a document");
    await control(page,"Policy text").fill(clause+"\n\nUnless the account is paused.\n\nSupport is open on Mondays.");
    await click("Choose paragraphs");
    const first=page.getByRole("checkbox",{name:/Lines 1–4/});
    const extra=page.getByRole("checkbox",{name:/Line 6/});
    const checked=page.getByRole("checkbox",{name:/included all relevant conditions/i});
    await first.check();
    await checked.check();
    await see(button(page,"Use selected text")).toBeDisabled();
    await see(page.getByRole("alert")).toContainText("line 6");
    await extra.check();
    await see(checked).not.toBeChecked();
    await see(button(page,"Use selected text")).toBeDisabled();
    await checked.check();
    await see(button(page,"Use selected text")).toBeEnabled();
    await click("Use selected text");
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("Unless the account is paused");
    await see(button(page,"Confirm and replay")).toBeDisabled();
  }finally{await browser.close();await pair.stop()}
});

test("a delayed file read cannot overwrite new text or hide a following Markdown exception",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:360,height:740}});
    const click=(name:string)=>button(page,name).click();
    page.setDefaultTimeout(4000);
    await page.goto(pair.url);
    await click("Use a document");
    await page.evaluate(()=>{
      const read=File.prototype.arrayBuffer;
      File.prototype.arrayBuffer=async function(){
        await new Promise<void>(resolve=>document.addEventListener("read-file",()=>resolve(),{once:true}));
        return read.call(this);
      };
    });
    await page.locator('input[type="file"]').setInputFiles(file("slow.md","Old sample"));
    await see(button(page,"Reading…")).toBeDisabled();
    const text=clause+"\n\n- **Exception:** No access if refunded.";
    await control(page,"Policy text").fill(text);
    await page.evaluate(()=>document.dispatchEvent(new Event("read-file")));
    await click("Choose paragraphs");
    await see(page.getByRole("dialog")).not.toContainText("Old sample");
    await page.getByRole("checkbox",{name:/Lines 1–4/}).check();
    await page.getByRole("checkbox",{name:/included all relevant conditions/i}).check();
    await see(button(page,"Use selected text")).toBeDisabled({timeout:800});
    await see(page.getByRole("alert")).toContainText("line 6");
    await click("Edit text");
    await see(control(page,"Policy text")).toHaveValue(text);
  }finally{await browser.close();await pair.stop()}
});

test("a short rule can focus a benefit without a file or separate question",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(5000);
    const click=(name:string)=>button(page,name).click();
    const focus=page.getByRole("combobox",{name:"Benefit to check",exact:true});
    const plan=control(page,"Pro grants");
    await page.goto(pair.url);
    await click("Review rule");
    await see(focus).toHaveValue("",{timeout:1200});
    await see(focus.locator("option")).toHaveText(["All benefits","Course","Chat"]);
    await focus.selectOption("Chat");
    await see(page.locator("main")).toContainText("Will Chat stay");
    await plan.fill("Course, Forum");
    await see(page.getByRole("alert")).toContainText("Chat");
    await see(button(page,"Confirm and replay")).toBeDisabled();
    await focus.selectOption("Forum");
    await see(button(page,"Confirm and replay")).toBeEnabled();
    await layout(page,"direct question");
    await scan(page,"direct question");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Pro expires/}).click();
    const answer=page.locator("[data-focus-answer]");
    await see(answer).toContainText("Forum ends with Pro");
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await click("See evidence");
    await see(page.getByRole("dialog")).toContainText("Forum ends with Pro");
    await see(page.getByRole("dialog")).not.toContainText("selected text");
    await page.keyboard.press("Escape");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await see(answer).toContainText("Forum ends with Pro");
    await click("Previous step");
    await see(answer).toHaveCount(0);
    await click("Edit rule");
    await click("Review rule");
    await see(focus).toHaveValue("Forum");
    await focus.selectOption("");
    await click("Edit rule");
    await click("Review rule");
    await see(focus).toHaveValue("");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Pro expires/}).click();
    await see(answer).toHaveCount(0);
  }finally{await browser.close();await pair.stop()}
});

test("a document question can be corrected without reloading the original file",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(4500);
    const click=(name:string)=>button(page,name).click();
    const focus=page.getByRole("combobox",{name:"Benefit to check",exact:true});
    await page.goto(pair.url);
    await click("Use a document");
    await control(page,"Policy text").fill(clause);
    await click("Choose paragraphs");
    await control(page,"Benefit to check").fill("Webinars");
    await click("Use selected text");
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("Webinars");
    await focus.selectOption("Webinar",{timeout:1200});
    await see(page.getByRole("alert")).toHaveCount(0);
    await see(page.locator("main")).toContainText("Will Webinar stay");
    await click("Edit rule");
    await see(page.getByRole("heading",{level:1})).toContainText("Will Webinar stay");
    await click("Review rule");
    await see(focus).toHaveValue("Webinar");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-focus-answer]")).toContainText("Webinar is lost");
    await click("See evidence");
    await see(page.getByRole("dialog")).toContainText("Lines 1–4");
    await page.keyboard.press("Escape");
    await click("Edit rule");
    await control(page,"Proposed rule").fill("When Silver expires, remove its benefits.");
    await click("Review rule");
    await see(focus).toHaveValue("");
  }finally{await browser.close();await pair.stop()}
});

test("a focused two-line proposal fits a projector without hiding confirmation",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(4000);
    await page.goto(pair.url);
    await control(page,"Proposed rule").fill("After the Pro subscription expires, revoke all Pro access. Keep access until the paid period ends. Preserve independently purchased access.");
    await button(page,"Review rule").click();
    await page.getByRole("combobox",{name:"Benefit to check"}).selectOption("Course");
    for(const [width,height] of [[1280,720],[1366,768],[1440,810],[1440,900]]) {
      await page.setViewportSize({width,height});
      const box=await button(page,"Confirm and replay").boundingBox();
      expect.soft(box!.y+box!.height,width+" x "+height).toBeLessThanOrEqual(height);
    }
  }finally{await browser.close();await pair.stop()}
});
