import { expect, test } from "vitest";
import { expect as see } from "@playwright/test";
import { layout, scan } from "./accessibility.ts";
import { spellingPairs } from "../client/spelling.ts";
import { trackErrors } from "./journey.ts";
import { openBrowser, testPreview } from "./support.ts";

const draft="Lifetime grants: Workshop. Gold grants: Workhosp, Chat. When Gold expires, remove all Gold benefits.";

test.each([320,390,1280])("review similar spellings before a typo can hide shared access at %ipx",async width=>{
  const pair=await testPreview(), browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height:width===320?568:width===390?844:720}});
    page.setDefaultTimeout(4500);
    const errors=trackErrors(page),sent:string[]=[];
    page.on("request",r=>{if(r.method()==="POST")sent.push(r.url().split("/").at(-1)!)});
    const btn=(name:string)=>page.getByRole("button",{name,exact:true});
    const click=(name:string)=>btn(name).click();
    const input=(name:string)=>page.getByRole("textbox",{name,exact:true});
    const life=input("Lifetime grants"),gold=input("Gold grants");
    const warning=page.locator("[data-spelling]");
    const distinct=page.getByRole("checkbox",{name:/different benefits/i});
    const confirm=btn("Confirm and replay");
    await page.goto(pair.url);
    await input("Proposed rule").fill(draft);
    await click("Review rule");
    await see(gold).toHaveValue("Workhosp, Chat");
    await see(confirm).toBeDisabled({timeout:950});
    await see(warning).toContainText("Workshop");
    await see(warning).toContainText("Workhosp");
    await see(warning.locator("mark")).toHaveText(["hos","sho"],{timeout:950});
    await see(distinct).not.toBeChecked();
    await layout(page,"check spellings");
    if(width===390)await scan(page,"check spellings");
    await distinct.press("Space");
    await see(confirm).toBeEnabled();
    await life.fill("Workshop, Studio");
    await see(distinct).not.toBeChecked();
    await see(confirm).toBeDisabled();
    await gold.fill("Workshop, Chat");
    await see(warning).toHaveCount(0);
    await see(confirm).toBeEnabled();
    await click("Use written lists");
    await see(distinct).not.toBeChecked();
    await see(confirm).toBeDisabled();
    await click("Undo list reset");
    await see(warning).toHaveCount(0);
    expect(sent).toEqual(["parse"]);
    await confirm.click();
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await click("Edit rule");
    await click("Review rule");
    await gold.fill("Workhsop, Chat");
    await see(confirm).toBeDisabled();
    await distinct.check();
    await confirm.click();
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Possible");
    await see(page.locator('[data-grant="Gold → Workhsop"]')).toHaveAttribute("data-state","ended");
    await see(page.locator('[data-grant="Lifetime → Workshop"]')).toHaveAttribute("data-state","active");
    await click("Edit rule");
    await click("Review rule");
    await see(distinct).not.toBeChecked();
    await see(confirm).toBeDisabled();
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},40_000);

test("adding purchases requires fresh confirmation only for new near matches with the expiring plan",async()=>{
  const pair=await testPreview(), browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(4500);
    const errors=trackErrors(page),sent:string[]=[];
    page.on("request",r=>{if(r.url().endsWith("/api/combinations"))sent.push("check")});
    const btn=(name:string)=>page.getByRole("button",{name,exact:true});
    const click=(name:string)=>btn(name).click();
    const check=btn("Check combinations");
    const distinct=page.getByRole("checkbox",{name:/different benefits/i});
    await page.goto(pair.url);
    await page.getByLabel("Proposed rule",{exact:true}).fill(draft.replace("Workhosp","Seminar"));
    for (const name of ["Review rule","Confirm and replay","Next step","Next step","Next step","Try more purchases","Add purchase"])await click(name);
    const first=page.getByLabel("Purchase 1 grants");
    await first.fill("Semniar");
    await see(check).toBeDisabled({timeout:950});
    await see(distinct).not.toBeChecked();
    await layout(page,"extra purchase name check");
    await scan(page,"extra purchase name check");
    expect(sent).toEqual([]);
    await distinct.check();await check.click();
    await see(page.locator(".counts")).toContainText("0 of 4");
    await distinct.uncheck();
    await see(page.locator(".counts")).toHaveCount(0);
    await see(check).toBeDisabled();
    await distinct.check();
    await first.fill("Seminar, Semniar");
    await see(distinct).toHaveCount(0);
    await first.fill("Seminar");
    await check.click();
    await see(page.locator(".counts")).toContainText("2 of 4");
    await first.fill("Semniar");
    await see(page.locator(".counts")).toHaveCount(0);
    await see(distinct).not.toBeChecked();
    await click("Remove purchase 1");
    await see(distinct).toHaveCount(0);
    await see(check).toBeEnabled();
    expect(sent).toEqual(["check","check"]);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("small spelling cues agree with independently generated edits across 104,976 ordered name pairs",()=>{
  // Generate edits directly, without reusing the common-prefix comparison.
  const alphabet="abc";
  const words=[4,5].flatMap(n=>Array.from({length:3**n},(_,i)=>
    i.toString(3).padStart(n,"0").replace(/\d/g,d=>alphabet[Number(d)])));
  let total=0;
  for(const word of words){
    const edits=new Set<string>();
    for(let i=0;i<=word.length;i++){
      for(const letter of alphabet) edits.add(word.slice(0,i)+letter+word.slice(i));
      if(i===word.length)continue;
      const shorter=word.slice(0,i)+word.slice(i+1);
      edits.add(shorter);
      for(const letter of alphabet) edits.add(word.slice(0,i)+letter+word.slice(i+1));
      for(const position of [i-2,i-1,i+1,i+2]){
        if(position>=0 && position<=shorter.length)
          edits.add(shorter.slice(0,position)+word[i]+shorter.slice(position));
      }
    }
    edits.delete(word);
    const matches=words.filter(other=>spellingPairs([word],[[other]]).length!==0);
    expect(matches,word).toEqual(words.filter(other=>edits.has(other)));
    total+=matches.length;
  }
  expect(total).toBe(6462);
});

test("flag small spelling differences across purchases while keeping exact names and product codes distinct",()=>{
  for(const [a,b] of [["Workshop","Workhosp"],["Workshop","Workhsop"],["Workshop","Workhop"],["Café","Cafe"],
    ["Workshop","Workshopp"],["Course","Courze"],["Chat","Ch at"],["Course Kit","Course-kit"],
    ["Studio","Ｓｔｕｄｉｏ"],["课程会员访问","课程会员访问信"],["Kit’s guide","Kit's guide"]]){
    expect(spellingPairs([a],[[b]]),a).toEqual([[a,b]]);
    expect(spellingPairs([b],[[a],[a]]),b).toEqual([[b,a]]);
    expect(spellingPairs([a],[[b,a]]),a).toEqual([]);
    expect(spellingPairs([a,b],[[b]]),a).toEqual([]);
  }
  for(const [a,b] of [["Chat","Chat"],["Course 1","Course 2"],["Course A","Course B"],["A1","A2"],
    ["C++","C#"],["Lab","Labs"],["Course","Workbook"],["C++ workshop","C workshop"],["Training","Coaching"]]){
    expect(spellingPairs([a],[[b]]),a+" / "+b).toEqual([]);
  }
  expect(spellingPairs(["Workshop","Course"],[["Workshop"],["Workhsop","Course"],["Workshp","Coure"]]))
    .toEqual([["Workshop","Workhsop"],["Workshop","Workshp"],["Course","Coure"]]);
});

test("each warning needs its own decision and multiple spelling cues fit a narrow screen",async()=>{
  const pair=await testPreview(), browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:320,height:568}});
    page.setDefaultTimeout(4500);
    const errors=trackErrors(page);
    await page.goto(pair.url);
    await page.getByRole("button",{name:"Review rule"}).click();
    const confirm=page.getByRole("button",{name:"Confirm and replay"});
    const lifetime=page.getByLabel("Lifetime grants",{exact:true});
    const plan=page.getByLabel("Pro grants",{exact:true});
    const distinct=page.getByRole("checkbox",{name:/different benefits/});
    const literal=page.getByRole("checkbox",{name:/just benefit names/});
    const long="Z".repeat(63);
    await lifetime.fill("Workshop, "+long+"A, After Hours");
    await plan.fill("Workhsop, "+long+"B, Course");
    const list=page.getByRole("list",{name:"Similar benefit names"});
    await see(list.getByRole("listitem")).toHaveCount(2);
    await see(list.locator("mark")).toHaveText(["hs","sh","B","A"]);
    await layout(page,"several spelling cues");
    await scan(page,"several spelling cues");
    await literal.check();
    await see(confirm).toBeDisabled();
    await distinct.check();
    await see(confirm).toBeEnabled();
    await literal.uncheck();
    await see(confirm).toBeDisabled();
    await plan.fill("Workhosp, Course");
    await see(distinct).not.toBeChecked();
    await see(literal).not.toBeChecked();
    await see(list).toHaveCount(0);
    await lifetime.fill("WORKHOSP");
    await see(page.getByRole("alert")).toContainText("matching capitalization");
    await see(distinct).toHaveCount(0);
    await see(confirm).toBeDisabled();
    await lifetime.fill("Workshop");
    await plan.fill("Workshp");
    await see(page.locator("[data-spelling] mark")).toHaveText("o");
    await lifetime.fill("Studio 👩‍🎨");
    await plan.fill("Studio 👨‍🎨");
    await see(page.locator("[data-spelling] mark")).toHaveText(["👨‍🎨","👩‍🎨"]);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});
