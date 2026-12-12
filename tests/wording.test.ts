import { guidance, reviewValues, wording, type Input } from "../client/sentences.ts";
import { plan, course } from "./degree-cases.ts";
import { expect as see } from "@playwright/test";
import { expect, test } from "vitest";
import { openBrowser, testPreview } from "./support.ts";
import { layout, scan } from "./accessibility.ts";
import { trackErrors } from "./journey.ts";
import { parseRule } from "../server/language.ts";

const checks=[
  ["Graduation plan", "Can I graduate by May 2028 with up to 3 courses per term?", "Spring 2028", "Possible", "Spring 2028"],
  ["Internship eligibility", "Graduate in June 2029. The internship accepts graduates from March 2029 through June 2029.", "June 2029", "Possible", "In the window"],
  ["Shared payment", "Can we split $75.50 equally among 2 people with a $35 cap?", "$75.50", "Conflict", "$37.75 each"],
  ["Student placements", "Place 12 students in 9 slots.", "12", "Conflict", "3 students waiting"],
  ["Plan renewal", "Keep a 15% discount on a $108 plan. The renewal rule keeps the discount.", "15%", "Possible", "$91.80"],
  ["Refund window", "Purchased 2028-02-29. Delivered 2028-03-04. Allow refunds within 21 days of purchase.", "2028-02-29", "Conflict", "Mar 22, 2028"]
];

test("all six examples preview exact changes and recalculate only on confirmation, with undo",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage();
    page.setDefaultTimeout(4500);
    const errors=trackErrors(page),posts:string[]=[];
    page.on("request",r=>{if(r.url().endsWith("/api/analyze"))posts.push(r.postData()!);});
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const dialog=page.getByRole("dialog"),answer=page.locator("[data-answer]");
    const editor=page.getByRole("textbox",{name:"Your wording"});
    const result=page.locator("[data-verdict]");
    await page.goto(pair.url);
    for(const [index,[example,sentence,fact,verdict,target]] of checks.entries()){
      await page.setViewportSize(index%2 ? {width:320,height:670} : {width:1280,height:720});
      await button("Examples").click();
      await page.getByRole("button",{name:new RegExp(example)}).click();
      await see(result).toHaveText("Conflict");
      const original=await answer.innerText(),before=posts.length;
      await button("Use a sentence").press("Enter");
      await see(dialog).toBeVisible();
      await see(editor).toBeFocused();
      await button("Review values").click();
      await see(dialog).toContainText("match your current values");
      await see(button("Use these values")).toBeDisabled();
      await editor.fill(sentence);
      await button("Review values").press("Enter");
      await see(dialog.locator("dl")).toContainText(fact);
      await see(button("Use these values")).toBeFocused();
      await see(dialog.getByRole("heading")).toBeInViewport({ratio:1,timeout:800});
      await see(button("Use these values")).toBeInViewport({ratio:1});
      await layout(page,"confirm "+example);
      if(index===0 || index===5) await scan(page,"confirm "+example);
      expect(posts.length).toBe(before);
      await button("Use these values").press("Enter");
      await see(dialog).toHaveCount(0);
      await see(answer).toBeFocused();
      await see(result).toHaveText(verdict);
      await see(answer).toContainText(target);
      expect(posts.length).toBe(before+1);
      expect(posts.at(-1)).not.toContain(sentence);
      if(!index) {
        await see(page.getByRole("combobox",{name:"Courses per term",exact:true})).toHaveValue("3");
        await see(page.getByLabel("Target term")).toHaveValue("2");
      }
      await button("Undo").click();
      await see(result).toHaveText("Conflict");
      expect(await answer.innerText()).toBe(original);
      await see(button("Undo")).toBeDisabled();
    }
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("edited fields, blocked sentences, old replies and cancellation never replace the last calculation",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(4000);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const editor=page.getByRole("textbox",{name:"Your wording"});
    const preview=button("Review values"),apply=button("Use these values");
    const error=page.getByRole("alert"),dialog=page.getByRole("dialog");
    await page.goto(pair.url);
    await button("Examples").click();
    await page.getByRole("button",{name:/Student placements/}).click();
    const students=page.getByLabel("Students",{exact:true});
    await students.fill("19");
    await see(button("Use a sentence")).toBeDisabled();
    await see(page.locator("[data-answer]")).toContainText("Recalculate");
    await button("Recalculate").click();
    await see(page.locator("[data-result]")).toHaveText("14 students waiting");
    await button("Use a sentence").click();
    await see(editor).toHaveValue(/19 students/);
    await editor.fill("Place 17 students in 18 slots. Unless the student is absent.");
    await preview.click();
    await see(error).toContainText("complete");
    await see(apply).toHaveCount(0);
    await editor.fill("x".repeat(1201));
    await see(editor).toHaveValue("x".repeat(1201));
    await see(error).toContainText("1,200");
    await see(preview).toBeDisabled();
    const input="Place 17 students in 18 slots.";
    await editor.fill(input);
    await page.route("**/api/parse",r=>r.fulfill({json:parseRule({domain:"peri",text:"Place 12 students in 5 slots."})}),{times:1});
    await preview.click();
    await see(error).toContainText("match");
    await see(editor).toHaveValue(input);
    await see(apply).toHaveCount(0);
    await page.route("**/api/parse",r=>r.abort(),{times:1});
    await preview.click();
    await see(error).toContainText("unavailable");
    await see(editor).toHaveValue(input);
    let release!:()=>void;
    const held=new Promise<void>(r=>{release=r});
    await page.route("**/api/parse",async r=>{await held;await r.continue()},{times:1});
    const request=page.waitForRequest("**/api/parse");
    await preview.click();
    await request;
    await editor.fill("Place 14 students in 12 slots.");
    await preview.click();
    await see(dialog.locator("dl")).toContainText("14");
    const returned=page.waitForResponse("**/api/parse");
    release();
    await (await returned).finished();
    await see(dialog.locator("dl")).toContainText("14");
    await see(dialog.locator("dl")).not.toContainText("17");
    await editor.fill("Place 21 students in 17 slots.");
    await see(apply).toHaveCount(0);
    await page.keyboard.press("Escape");
    await see(button("Use a sentence")).toBeFocused();
    await see(students).toHaveValue("19");
    await see(page.locator("[data-result]")).toHaveText("14 students waiting");
    await button("Undo").click();
    await see(students).toHaveValue("7");
  }finally{await browser.close();await pair.stop()}
});

test("a deadline never rounds to a different semester and a short proposal preserves the other inputs",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage();
    page.setDefaultTimeout(4500);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const editor=page.getByRole("textbox",{name:"Your wording"});
    await page.goto(pair.url);
    await click("Examples");
    await page.getByRole("button",{name:/Graduation plan/}).click();
    const capacity=page.getByRole("combobox",{name:"Courses per term",exact:true});
    await capacity.selectOption("5");
    await page.getByLabel("Foundations complete").check();
    await click("Use a sentence");
    for(const text of ["Finish by April 2028.","Graduate by December 2030."]){
      await editor.fill(text);
      await click("Review values");
      await see(page.getByRole("alert")).toContainText("May or December");
      await see(page.getByRole("button",{name:"Use these values"})).toHaveCount(0);
    }
    await editor.fill("I need to finish by December 2029.");
    await click("Review values");
    await see(page.getByRole("dialog")).toContainText("Fall 2029");
    await click("Use these values");
    await see(capacity).toHaveValue("5");
    await see(page.getByLabel("Foundations complete")).toBeChecked();
    await see(page.getByLabel("Target term")).toHaveValue("5");
    await click("Examples");
    await page.getByRole("button",{name:/Refund window/}).click();
    await page.getByLabel("Purchase date").fill("2026-12-02");
    await page.getByLabel("Delivery date").fill("2026-12-06");
    await click("Recalculate");
    await click("Use a sentence");
    await editor.fill("Refunds within 7 days of delivery.");
    await click("Review values");
    await see(page.getByRole("dialog").locator("dl")).toContainText("2026-12-06");
    await click("Use these values");
    await see(page.locator("[data-verdict]")).toHaveText("Possible");
    await see(page.getByLabel("Purchase date")).toHaveValue("2026-12-02");
    await see(page.getByLabel("Delivery date")).toHaveValue("2026-12-06");
    await see(page.getByLabel("Refund days")).toHaveValue("7");
    await see(page.getByLabel("Proposed start")).toHaveValue("delivery");
  }finally{await browser.close();await pair.stop()}
});

test("editing starts from current facts across 1,200 round trips including boundary amounts and counts",()=>{
  const observed=new Set<string>();
  function check(input:Input) {
    const text=wording(input);
    const parsed=parseRule({domain:input.domain,text});
    const preview=reviewValues(input,parsed);
    if(typeof preview==="string") throw Error(text+" → "+preview);
    expect(preview.next,text).toEqual(input);
    expect(preview.changed).toBe(false);
    observed.add(input.domain);
  }
  const base={confirmed:true as const,assumptions:["local-illustration"] as ["local-illustration"],provenance:{source:"local" as const}};
  for(let i=0;i<200;i++) {
    const priceCents=[1,10,29,55,1505,99_999_999][i] ?? (i*69937)%99_999_999+1;
    const count=i===0 ? 500 : i;
    const month=String((i%12)+1).padStart(2,"0");
    const year=2000+i%100;
    check({...base,domain:"string",facts:{degree:year+"-"+month},rules:{first:"2000-01",last:"2099-12"}});
    check({...base,domain:"bilt",facts:{totalCents:priceCents,people:count},rules:{capCents:i===0?0:priceCents}});
    check({...base,domain:"peri",facts:{students:count},rules:{slots:i===0?500:i-1}});
    check({...base,domain:"netlify",facts:{priceCents,discount:i%101},rules:{preserve:i%2===0}});
    check({...base,domain:"vert",facts:{purchase:year+"-"+month+"-01",delivery:year+"-"+month+"-28"},
      rules:{days:i===0?365:i-1,basis:i%2===0?"purchase":"delivery"}});
    check(plan([course("start",[0,1,2])],1+i%8,i%6,6));
  }
  expect([...observed].sort()).toEqual(Object.keys(guidance).sort());
});
