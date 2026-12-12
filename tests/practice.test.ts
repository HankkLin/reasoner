import {afterAll,beforeAll,expect,test} from "vitest";
import {expect as see,type Browser,type Page} from "@playwright/test";
import {openBrowser,testPreview} from "./support.ts";
import {trackErrors} from "./journey.ts";
import {layout,scan} from "./accessibility.ts";
import {examples} from "../client/examples.ts";
import {practiceFromHash} from "../client/practice.ts";

test("only a complete two-digit practice number selects one of the 20 editable examples",()=>{
  const domains=[
    "membership","membership","membership","membership","membership","membership",
    "graduation","graduation","string","string","bilt","bilt","peri","peri","netlify","netlify",
    "vert","vert","membership","membership"
  ];
  const inputs=new Set<string>();
  for(let i=1;i<=domains.length;i++){
    const number=String(i).padStart(2,"0");
    const draft=practiceFromHash("#practice-"+number);
    expect(draft).toEqual({domain:domains[i-1],number,text:expect.any(String)});
    expect(draft!.text.trim().length).toBeGreaterThan(0);
    expect(draft!.text.length).toBeLessThanOrEqual(1200);
    inputs.add(draft!.text);
  }
  expect(inputs.size).toBe(20);
  for(const value of ["","00","001","21","99","-1","1e1"," 1","01 ","01?text=abc","01#practice-02","%30%31","__proto__"])
    expect(practiceFromHash("#practice-"+value)).toBeNull();
  for(const hash of ["","#review","#other","#Practice-01"])
    expect(practiceFromHash(hash)).toBeUndefined();
});

let pair:Awaited<ReturnType<typeof testPreview>>;
let browser:Browser;
beforeAll(async()=>{
  pair=await testPreview();
  browser=await openBrowser();
});
afterAll(async()=>{
  await browser?.close();
  await pair?.stop();
});

const button=(page:Page,name:string)=>page.getByRole("button",{name,exact:true});
const draft=(page:Page)=>page.getByLabel("Proposed rule");
const wording=(page:Page)=>page.getByRole("textbox",{name:"Your wording"});

test("a case number opens a new unconfirmed membership draft without sharing edits",async()=>{
  const context=await browser.newContext({viewport:{width:1280,height:720}});
  try {
    const posts:string[]=[];
    context.on("request",r=>{if(r.method()!=="GET")posts.push(r.url())});
    const first=await context.newPage(),second=await context.newPage();
    const errors=[trackErrors(first),trackErrors(second)];
    await first.goto(pair.url+"/#practice-01");
    const prompt="Lifetime grants: Workshop.\nGold grants: Workshop, Office hours.\nWhen Gold expires, remove all Gold benefits.\nKeep lifetime access.\nWill Workshop stay when Gold expires?";
    await see(draft(first)).toHaveValue(prompt,{timeout:1500});
    await see(first.locator("[data-practice]")).toContainText("Practice 01");
    await see(first.locator("[data-verdict]")).toHaveCount(0);
    await layout(first,"practice rule");
    await scan(first,"practice rule");
    const changed=prompt.replace("Lifetime grants: Workshop","Lifetime grants: Archive");
    await draft(first).fill(changed);
    await see(first.locator("[data-practice]")).toHaveCount(0);
    // A fragment change in an existing tab must never overwrite the current text.
    await first.goto(new URL("#practice-03",first.url()).href);
    await see(draft(first)).toHaveValue(changed);
    await second.goto(pair.url+"/#practice-03");
    await see(draft(second)).toHaveValue(/refund pending/);
    expect(posts).toEqual([]);
    await button(second,"Review rule").click();
    await see(second.getByRole("alert")).toContainText("refund pending");
    await see(button(second,"Confirm and replay")).toBeDisabled();
    await first.bringToFront();
    await button(first,"Review rule").click();
    await see(first.getByLabel("Lifetime grants",{exact:true})).toHaveValue("Archive");
    await button(first,"Confirm and replay").click();
    await first.getByRole("button",{name:/Gold expires/}).click();
    await see(first.locator("[data-verdict]")).toHaveText("Possible");
    await button(first,"Edit rule").click();
    await button(first,"Reset").click();
    await see(draft(first)).toHaveValue(examples.membership.rule);
    await see(second.getByRole("alert")).toContainText("refund pending");
    expect(errors).toEqual([[],[]]);
  } finally {await context.close()}
});

test("a numeric practice link opens a sentence to review, never an automatic change",async()=>{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  try{
    const errors=trackErrors(page),posts:string[]=[];
    page.on("request",r=>{if(r.method()==="POST") posts.push(r.postData()??"")});
    await page.goto(pair.url+"/#practice-12");
    const modal=page.getByRole("dialog");
    await see(modal).toBeVisible({timeout:1500});
    await see(modal.locator("[data-practice]")).toContainText("Practice 12");
    await see(modal).toContainText("Shared payment");
    await see(wording(page)).toHaveValue("Can we split $82.50 equally among 3 people with a $27.50 cap?");
    await see(wording(page)).toBeFocused();
    await see(button(page,"Use these values")).toHaveCount(0);
    expect(posts).toEqual([]);
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await see(page.locator(".planner")).toBeHidden();
    await page.setViewportSize({width:844,height:390});
    const review=await button(page,"Review values").boundingBox();
    expect(review).toBeTruthy();
    expect(review!.y+review!.height).toBeLessThanOrEqual(390);
    await page.setViewportSize({width:390,height:844});
    await layout(page,"practice sentence");
    await scan(page,"practice sentence");
    await wording(page).fill("Split $90 equally among 3 people with a $29 cap.");
    await button(page,"Review values").click();
    await see(modal).toContainText("$29.00");
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    expect(posts).toHaveLength(1);
    expect(posts[0]).toContain("Split $90 equally");
    await see(button(page,"Use these values")).toBeEnabled();
    await button(page,"Use these values").click();
    await see(page.locator("[data-answer]")).toBeFocused();
    await see(page.getByLabel("Bill total (USD)")).toHaveValue("90.00");
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await button(page,"Undo").click();
    await see(page.getByLabel("Bill total (USD)")).toHaveValue("198.00");
    await button(page,"Use a sentence").click();
    await see(wording(page)).toHaveValue(/198/);
    await see(modal.locator("[data-practice]")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await see(button(page,"Use a sentence")).toBeFocused();
    expect(errors).toEqual([]);
  }finally{await page.close()}
});

test("canceling practice returns to the regular planner without reopening the draft",async()=>{
  const page=await browser.newPage();
  try{
    await page.goto(pair.url+"/#practice-08");
    await see(wording(page)).toHaveValue(/May 2028/,{timeout:1500});
    await see(page.locator(".planner")).toBeHidden({timeout:800});
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await see(button(page,"Use a sentence")).toBeFocused();
    await see(page.locator(".planner")).toBeVisible();
    await see(page.getByLabel("Target term")).toHaveValue("0");
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    for(const name of [/Internship eligibility/,/Graduation plan/]){
      await button(page,"Examples").click();
      await page.getByRole("button",{name}).click();
      await see(page.getByRole("dialog")).toHaveCount(0);
    }
    await page.reload();
    await see(wording(page)).toHaveValue(/May 2028/);
    await button(page,"Review values").click();
    await button(page,"Use these values").click();
    await see(page.locator("[data-verdict]")).toHaveText("Possible");
    await see(page.locator("[data-earliest]")).toHaveText("Spring 2028");
  }finally{await page.close()}
});

test("unexpected practice fragments cannot supply a rule or cause a silent substitution",async()=>{
  const page=await browser.newPage();
  try{
    const posts:string[]=[];
    page.on("request",r=>{if(r.method()!=="GET")posts.push(r.url())});
    for(const id of ["00","99","1","01-draft","03?text=PersonalTest484","%31%32"]){
      await page.goto("about:blank");
      await page.goto(pair.url+"/#practice-"+id);
      await see(page.locator("main")).toContainText("This practice case is unavailable",{timeout:1500});
      await see(draft(page)).toHaveValue(examples.membership.rule);
      await see(page.locator("body")).not.toContainText("PersonalTest484");
      await see(page.getByRole("dialog")).toHaveCount(0);
    }
    expect(posts).toEqual([]);
  }finally{await page.close()}
});
