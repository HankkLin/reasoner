import { expect, test } from "vitest";
import { expect as see, type Page } from "@playwright/test";
import { openBrowser, testPreview } from "./support.ts";
import { scan, layout } from "./accessibility.ts";
import { trackErrors } from "./journey.ts";
import { startsCondition } from "../client/document.ts";

async function checkSearch(page:Page){
  // Intersection alone counts a control covered by the sticky heading.
  const search=page.locator(".find-bar input, .find-bar button");
  const visible=await search.evaluateAll(controls=>controls.map(control=>{
    const dialog=control.closest("dialog")!;
    const rect=control.getBoundingClientRect();
    return rect.top>=dialog.querySelector("header")!.getBoundingClientRect().bottom &&
      rect.bottom<=dialog.getBoundingClientRect().bottom &&
      control.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2));
  }));
  expect(visible).toEqual([true,true,true]);
}

test("numbered and marked-up exception headings remain attached to the preceding rule",()=>{
  for(const text of ["Section 2.1 Exceptions","02   EXCEPTIONS","1.Unless already refunded.","3)Except on weekends.","3.2.4) Unless they already paid.",
    "# 04. **Subject to approval**","B. Only when the customer requests a refund.","• 5. Provided that the account is active."])
    expect(startsCondition(text),text).toBe(true);
  for(const ordinary of ["Gold grants: Exceptions desk.","Policy conditions","3 courses","Monthly plan","Gift box"])
    expect(startsCondition(ordinary),ordinary).toBe(false);
});

test.each([1280,390,320])("find literal phrases and signs of conditions without filtering or expanding the selected text at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width,height:width===320?640:width===390?844:720}});
    page.setDefaultTimeout(4500);
    const errors=trackErrors(page),sent:string[]=[];
    page.on("request",r=>{if(r.method()!=="GET")sent.push(r.postData()??"")});
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const click=(name:string)=>button(name).click();
    const parts=Array.from({length:200},(_,i)=>"Background section "+(i+1)+".");
    parts[1]="Gift certificates expire unless redeemed.";
    parts[27]="Private example [C++].";
    parts[72]="Lifetime grants: Atlas.";
    parts[73]="Gold grants: Atlas, Office hours.";
    parts[74]="When Gold expires, remove all Gold benefits.";
    parts[75]="Keep lifetime access.";
    parts[76]="Section 2.1 Exceptions";
    parts[77]="Unless a refund is pending.";
    parts[110]="Another source of ﬁne print, ｓｕｂｊｅｃｔ ｔｏ approval.";
    parts[199]="Other mention of ATLAS and [C++].";
    await page.goto(pair.url);
    await click("Use a document");
    const source=page.getByRole("textbox",{name:"Policy text",exact:true});
    await source.fill(parts.join("\n\n"));
    await click("Choose paragraphs");
    const group=page.getByRole("group",{name:"Policy paragraphs"});
    const choices=group.getByRole("checkbox");
    const current=group.locator("label[aria-current=true]");
    const opener=button("Find");
    await see(opener).toBeVisible({timeout:1100});
    await opener.press("Enter");
    const search=page.getByRole("searchbox",{name:"Find in policy"});
    await see(search).toBeFocused();
    await see(opener).toHaveAttribute("aria-expanded","true");
    const row=page.locator(".find-toggle");
    const edit=button("Edit text");
    const y=async (item:typeof row)=>(await item.boundingBox())!.y;
    expect(Math.abs(await y(row)-await y(edit))).toBeLessThan(8);
    await see(current).toContainText("Gift certificates");
    // Four paragraphs contain five cues. "Unless" and "pending" share a line.
    await see(page.locator("[data-matches]")).toContainText("1 of 5");
    await click("Previous match");
    await see(current.locator("mark")).toHaveText("ｓｕｂｊｅｃｔ ｔｏ");
    await click("Next match");
    await click("Next match");
    await see(current).toContainText("Section 2.1 Exceptions");
    await see(current).toBeInViewport();
    await search.fill("[C++]");
    await see(current).toContainText("Private example");
    await search.press("Shift+Enter");
    await see(current).toContainText("Other mention of ATLAS");
    await see(current.locator("mark")).toHaveText("[C++]");
    await see(current).toBeInViewport();
    await search.press("Enter");
    await see(current).toContainText("Private example");
    await search.fill("not in this file");
    await see(page.locator("[data-matches]")).toContainText("No matching");
    await see(current).toHaveCount(0);
    await see(button("Next match")).toBeDisabled();
    await search.fill("atlas");
    await see(choices).toHaveCount(200);
    await see(current.locator("mark")).toHaveText("Atlas");
    await see(page.locator("[data-matches]")).toContainText("1 of 3");
    await see(choices.nth(72)).toBeInViewport();
    await choices.nth(72).check();
    await click("Next match");
    await see(current).toContainText("Office hours");
    await choices.nth(73).check();
    await click("Previous match");
    await see(current).toContainText("Lifetime grants");
    await see(choices.nth(72)).toBeChecked();
    await layout(page,"find in a long document");
    if(width===390) await scan(page,"find in a long document");
    await search.press("Escape");
    await see(opener).toBeFocused();
    await see(page.getByRole("dialog")).toBeVisible();
    await see(choices.nth(73)).toBeChecked();
    await choices.nth(74).check();
    await choices.nth(75).check();
    await see(page.getByRole("alert")).toContainText("153");
    await page.getByRole("checkbox",{name:/included all relevant/}).check();
    await see(button("Use selected text")).toBeDisabled();
    await choices.nth(76).check();
    await see(page.getByRole("alert")).toContainText("155");
    await choices.nth(77).check();
    await page.getByRole("checkbox",{name:/included all relevant/}).check();
    await click("Use selected text");
    await see(page.getByLabel("Proposed rule")).toHaveValue(parts.slice(72,78).join("\n\n"));
    expect(sent).toEqual([]);
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("Unless a refund is pending");
    expect(sent.map(text=>JSON.parse(text).text)).toEqual([parts.slice(72,78).join("\n\n")]);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},60_000);

test.each([[1280,720],[390,844],[320,568],[320,480],[568,320]])("flag a separated condition before importing from a short policy at %i x %i",async(width,height)=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width,height}});
    const errors=trackErrors(page),sent:string[]=[];
    page.setDefaultTimeout(4000);
    page.on("request",r=>{if(r.method()!=="GET")sent.push(r.postData()??"")});
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const parts=[
      "Trial members can opt out only if they are 18.",
      "Lifetime grants: Workshop.\nGold grants: Workshop, Chat.\nWhen Gold expires, remove all Gold benefits.\nKeep lifetime access.",
      "Support uses a separate inbox.",
      "Gold customers keep access\nunless a refund is pending."
    ];
    await page.goto(pair.url);
    await button("Use a document").click();
    await page.getByRole("textbox",{name:"Policy text",exact:true}).fill(parts.join("\n\n"));
    await button("Choose paragraphs").click();
    const rows=page.getByRole("group",{name:"Policy paragraphs"}).getByRole("checkbox");
    const note=page.locator("[data-omitted]");
    const agree=page.getByRole("checkbox",{name:/included all relevant/});
    await see(note).toHaveCount(0);
    await rows.nth(1).check();
    await see(note).toContainText("2 unselected paragraphs",{timeout:1300});
    const fits=async()=>{
      if(height>=720) await see(button("Use selected text")).toBeInViewport({ratio:1,timeout:1100});
    };
    await fits();
    await agree.check();
    await button("Review line 1").press("Enter");
    const current=page.locator(".paragraphs [aria-current]");
    await see(current.locator("mark")).toHaveText("only if");
    await see(current.locator("mark")).toBeInViewport();
    await checkSearch(page);
    await see(rows.nth(0)).not.toBeChecked();
    await see(rows.nth(0)).toBeFocused({timeout:1100});
    await button("Review line 11").click();
    await see(current.locator("mark")).toHaveText("unless");
    await see(current.locator("mark")).toBeInViewport();
    await checkSearch(page);
    await see(rows.nth(3)).not.toBeChecked();
    await see(agree).toBeChecked();
    await fits();
    await layout(page,"omitted conditions");
    if(width===320) await scan(page,"omitted conditions");
    await rows.nth(3).check();
    await see(note).toContainText("1 unselected paragraph");
    await see(agree).not.toBeChecked();
    await see(button("Use selected text")).toBeDisabled();
    await button("Select all").click();
    await see(note).toHaveCount(0);
    await rows.nth(0).uncheck();
    await rows.nth(2).uncheck();
    await see(rows.nth(1)).toBeChecked();
    await see(rows.nth(3)).toBeChecked();
    await agree.check();
    await button("Use selected text").click();
    expect(sent).toEqual([]);
    await button("Review rule").click();
    await see(page.getByRole("alert")).toContainText("refund is pending");
    await see(button("Confirm and replay")).toBeDisabled();
    expect(sent.map(row=>JSON.parse(row).text)).toEqual([[parts[1],parts[3]].join("\n\n")]);
    expect(errors).toEqual([]);
  } finally {await browser.close();await pair.stop()}
});

test.each([[568,320],[480,280]])("long policy matches stay visible when moving back in landscape at %i x %i",async(width,height)=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:"reduce"});
    page.setDefaultTimeout(4000);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const parts=[
      "Trial members can opt out only if they are 18.\n"+"Gold office information.\n".repeat(32)+"End of schedule.",
      "Lifetime grants: Workshop.\nGold grants: Workshop, Chat.\nWhen Gold expires, remove all Gold benefits.\nKeep lifetime access.",
      "Support uses a separate inbox.",
      "Gold customers keep access\n"+"Office hours information.\n".repeat(32)+"unless a refund is pending."
    ];
    await page.goto(pair.url);
    await page.getByLabel("Proposed rule",{exact:true}).fill("Will I keep Workshop when Gold expires?");
    await button("Use a document").click();
    await page.getByLabel("Policy text",{exact:true}).fill(parts.join("\n\n"));
    await button("Choose paragraphs").click();
    const rows=page.locator(".paragraphs input");
    const agree=page.getByRole("checkbox",{name:/included all relevant/});
    await rows.nth(1).check();
    await agree.check();
    const mark=page.locator(".paragraphs mark");
    const checkMatch=async(word:string)=>{
      await see(mark).toHaveText(word);
      await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      await see(mark).toBeInViewport({ratio:1,timeout:1100});
      await checkSearch(page);
    };
    await button("Review line 1").press("Enter");
    await button("Review line 76").click();
    await button("Review line 76").click();
    await button("Next match").click();
    await checkMatch("only if");
    await button("Previous match").click();
    await checkMatch("pending");
    const search=page.getByRole("searchbox",{name:"Find in policy"});
    await search.fill("Gold");
    for(const key of ["Enter","Shift+Enter"]){
      await search.press(key);
      await checkMatch("Gold");
      await see(search).toBeFocused();
    }
    await search.fill("not in this policy");
    await see(mark).toHaveCount(0);
    await search.fill("refund");
    await checkMatch("refund");
    await see(rows.nth(1)).toBeChecked();
    await see(page.locator(".paragraphs input:checked")).toHaveCount(1);
    await see(agree).toBeChecked();
  }finally{await browser.close();await pair.stop()}
});

test.each([
  {line:"Unless payment fails.",expected:["Unless","Unless"]},
  {line:"Unless payment is pending.",expected:["Unless","pending","Unless"]}
])("a condition deep in a paragraph stays visible after repeated jumps on a short phone · $line",async({line,expected})=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:320,height:568}});
    page.setDefaultTimeout(4000);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    await page.goto(pair.url);
    await button("Use a document").click();
    const rule="When Gold expires, remove all Gold benefits.";
    const extra=Array.from({length:30},(_,i)=>"Note "+i+".").join("\n")+"\n"+line;
    await page.getByLabel("Policy text",{exact:true}).fill(rule+"\n\nHelp desk.\n\n"+extra);
    await button("Choose paragraphs").click();
    await page.locator(".paragraphs input").first().check();
    const cue=page.locator(".paragraphs mark");
    for(const word of expected){
      await button("Review line 35").click();
      await see(cue).toHaveText(word);
      await see(cue).toBeFocused();
      await see(cue).toBeInViewport({ratio:1});
      await see(page.locator(".paragraphs input:checked")).toHaveCount(1);
      await page.locator(".paragraphs").evaluate(el=>{el.scrollTop=0});
    }
    await see(page.getByRole("checkbox",{name:/included all relevant/})).not.toBeChecked();
  }finally{await browser.close();await pair.stop()}
});

test.each([390,1280])("review each cue in the same paragraph without double-counting or changing the selection at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    page.setDefaultTimeout(4500);
    const errors=trackErrors(page),posts:string[]=[];
    page.on("request",r=>{if(r.method()!=="GET") posts.push(r.method())});
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const rule="When Gold expires, remove all Gold benefits.";
    const extra="Once the ﬁrst bill is paid, Workshop opens.\nCafe\u0301 passes stay ｕｎｌｅｓｓ refunded. One per user.";
    await page.goto(pair.url);
    await button("Use a document").click();
    await page.getByLabel("Policy text",{exact:true}).fill([rule,"Terms for Silver only",extra].join("\n\n"));
    await button("Choose paragraphs").click();
    const rows=page.getByRole("group",{name:"Policy paragraphs"}).getByRole("checkbox");
    const count=page.locator("[data-matches]");
    await rows.first().check();
    const ack=page.getByRole("checkbox",{name:/included all relevant/});
    await ack.check();
    for(const [line,word,ordinal] of [[5,"Once",1],[6,"ｕｎｌｅｓｓ",2],[6,"per user",3],[5,"Once",1]] as const){
      await see(page.locator("[data-omitted]")).toContainText("1 unselected paragraph may");
      await button("Review line "+line).click();
      await see(count).toContainText(ordinal+" of 3",{timeout:1200});
      await see(page.locator(".paragraphs mark")).toHaveText(word);
      await see(page.locator(".paragraphs mark")).toBeInViewport();
      await see(rows.last()).not.toBeChecked();
      await see(ack).toBeChecked();
    }
    await see(page.locator(".paragraphs label").last()).toContainText(extra);
    await rows.last().check();
    await see(ack).not.toBeChecked();
    await see(page.locator("[data-omitted]")).toHaveCount(0);
    await see(button("Use selected text")).toBeDisabled();
    await rows.last().uncheck();
    await ack.check();
    await button("Use selected text").click();
    await see(page.getByLabel("Proposed rule",{exact:true})).toHaveValue(rule);
    expect(posts).toEqual([]);
    expect(errors).toEqual([]);
  } finally {await browser.close();await pair.stop()}
});

test.each([320,1280])("search every literal occurrence in one paragraph by keyboard at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width,height:width===320?568:720}});
    page.setDefaultTimeout(4500);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const text="Lifetime grants: C++.\nGold grants: C++, Office hours.\nWhen Gold expires, remove all Gold benefits.\nWill C++ stay when Gold expires?";
    await page.goto(pair.url);
    await button("Use a document").click();
    await page.getByLabel("Policy text",{exact:true}).fill(text);
    await button("Choose paragraphs").click();
    await see(button("Find")).toBeVisible({timeout:1100});
    await button("Find").press("Enter");
    const search=page.getByRole("searchbox",{name:"Find in policy"});
    await search.fill("c++");
    const mark=page.locator(".paragraphs mark");
    for(const [key,n] of [["",1],["Enter",2],["Enter",3],["Enter",1],["Shift+Enter",3]] as const){
      if(key) await search.press(key);
      await see(page.locator("[data-matches]")).toContainText(n+" of 3");
      await see(mark).toHaveText("C++");
      expect(await mark.evaluate(node=>node.previousSibling?.textContent?.length)).toBe(text.split("C++").slice(0,n).join("C++").length);
      await see(search).toBeFocused();
      await see(page.locator(".paragraphs input")).toBeChecked();
    }
    await layout(page,"within-paragraph matches");
    if(width===320) await scan(page,"within-paragraph matches");
    await search.press("Escape");
    await see(button("Find")).toBeFocused();
    await button("Use selected text").click();
    await see(page.getByLabel("Proposed rule",{exact:true})).toHaveValue(text);
  } finally {await browser.close();await pair.stop()}
});
