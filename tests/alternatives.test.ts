import { test,expect } from "vitest";
import { expect as see } from "@playwright/test";
import { openBrowser,testPreview } from "./support.ts";
import { bruteForce,course,plan } from "./degree-cases.ts";
import { analyzeDegree, validateSchedule } from "../server/graduation.ts";
import { alternatives } from "../client/alternatives.ts";
import { scan,layout } from "./accessibility.ts";
import { trackErrors } from "./journey.ts";

test("a prerequisite, limited seats and a cycle require different explanations",()=>{
  const original=plan();
  const choices=alternatives(original);
  expect(choices.map(c=>[c.change,c.result.earliest,c.result.verdict])).toEqual([
    [{credit:"Foundations"},0,"Possible"],[{credit:"Capstone"},1,"Conflict"]
  ]);
  expect(analyzeDegree(original).earliest).toBe(2);
  const congested=plan([course("A",[0,1]),course("B",[0,1]),course("C",[0,1])],1);
  const seats=alternatives(congested).filter(c=>"capacity" in c.change);
  expect(seats.map(c=>[c.plan.rules.capacity,c.result.earliest])).toEqual([[2,1],[3,0]]);
  const cyclic=plan([course("A",[1],["B"]),course("B",[1],["A"])],1,0);
  expect(alternatives(cyclic).every(c=>c.result.verdict==="Conflict")).toBe(true);
  expect(alternatives(plan([course("Unknown",null)]))).toEqual([]);
  expect(alternatives(plan([course("Done",null,[],true)]))).toEqual([]);
  expect(alternatives(plan([course("In time",[0])]))).toEqual([]);
});

test("every displayed one-change outcome agrees with a fresh brute force search and leaves the input untouched",()=>{
  let seed=42,count=0;
  const random=(n:number)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return Math.floor(seed/4294967296*n);
  };
  for(let i=0;i<450;i++){
    const size=1+random(5);
    const courses=Array.from({length:size},(_,j)=>course("c"+j,[0,1,2].filter(()=>random(3)>0),
      Array.from({length:j},(_,k)=>"c"+k).filter(()=>!random(4)),!random(5)));
    const input=plan(courses,1+random(3),random(2));
    const original=structuredClone(input);
    const finish=bruteForce(original);
    const rows=alternatives(input);
    const n=courses.filter(c=>!c.completed).length;
    expect(rows.length).toBe(finish!==null && finish<=input.rules.target ? 0 : n+Math.max(0,n-input.rules.capacity));
    expect(new Set(rows.map(row=>JSON.stringify(row.change))).size).toBe(rows.length);
    for(const row of rows){
      count++;
      const copy=structuredClone(original);
      const change=row.change;
      if("credit" in change)copy.facts.courses.find(c=>c.id===change.credit)!.completed=true;
      else copy.rules.capacity=change.capacity;
      expect(row.plan).toEqual(copy);
      const alt=bruteForce(copy);
      expect(row.result.earliest).toBe(alt);
      expect(row.result.verdict).toBe(alt!==null && alt<=copy.rules.target?"Possible":"Conflict");
      if(alt!==null)expect(validateSchedule(copy,row.result.schedule)).toBe(true);
    }
    expect(input).toEqual(original);
  }
  console.log("Compared alternative plans",count);
  expect(count).toBeGreaterThan(800);
});

test("the eight-course limit has eight separate prior credits and seven larger loads",()=>{
  const courses=Array.from({length:8},(_,j)=>course("c"+j,[0,1,2,3,4,5]));
  const data=plan(courses,1,0,6);
  const start=performance.now();
  const rows=alternatives(data);
  expect(rows).toHaveLength(15);
  expect(rows.filter(row=>row.result.verdict==="Possible").map(r=>r.change)).toEqual([{capacity:8}]);
  expect(performance.now()-start).toBeLessThan(500);
});

test.each([360,1280])("preview a different schedule, try a prior credit or a larger load, then undo at %spx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width,height:width===360?740:720}});
    page.setDefaultTimeout(4400);
    const errors=trackErrors(page);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const finish=page.locator("[data-earliest]"),dialog=page.getByRole("dialog");
    const compare=button("Compare schedules");
    const capacity=page.getByRole("combobox",{name:"Courses per term",exact:true});
    const counts:string[]=[];
    page.on("request",r=>{if(r.method()==="POST")counts.push(new URL(r.url()).pathname.split("/").at(-1)!)});
    await page.goto(pair.url);
    await button("Examples").click();
    await page.getByRole("button",{name:/Graduation plan/}).click();
    await see(finish).toHaveText("Spring 2028");
    await compare.press("Enter",{timeout:1000});
    const choices=dialog.getByRole("radio");
    await see(choices).toHaveCount(2);
    await see(dialog).toContainText("The current limit already fits every unfinished course");
    await see(dialog).toContainText("Spring 2028");
    await see(choices.first()).toBeChecked();
    await see(dialog.locator("[data-option-answer]")).toContainText("Spring 2027");
    await see(dialog.locator("[data-option-answer]")).toContainText("Meets target");
    await choices.first().press("ArrowDown");
    await see(choices.last()).toBeChecked();
    await see(dialog.locator("[data-option-answer]")).toContainText("Fall 2027");
    await see(dialog.locator("[data-option-answer]")).toContainText("Misses target");
    await scan(page,"compare schedules");
    await layout(page,"compare schedules");
    await page.keyboard.press("Escape");
    await see(compare).toBeFocused();
    expect(counts).toEqual(["analyze"]);
    await see(button("Undo")).toBeDisabled();
    await see(finish).toHaveText("Spring 2028");
    await compare.click();
    await button("Try in plan").click();
    await see(dialog).toHaveCount(0);
    await see(finish).toHaveText("Spring 2027");
    await see(page.getByLabel("Foundations complete")).toBeChecked();
    await see(page.locator("[data-answer]")).toBeFocused();
    await see(compare).toHaveCount(0);
    await button("Undo").click();
    await see(finish).toHaveText("Spring 2028");
    await button("Edit Foundations").click();
    await page.getByLabel("Offered Spring 2027").check();
    await button("Save course").click();
    await button("Edit Capstone").click();
    await page.getByLabel("Requires Foundations").uncheck();
    await button("Save course").click();
    await see(finish).toHaveText("Spring 2027");
    await capacity.selectOption("1");
    await see(finish).toHaveText("Fall 2027");
    await compare.click();
    await see(choices).toHaveCount(3);
    await see(dialog.getByRole("radio",{name:/2 courses per term/})).toBeChecked();
    await button("Try in plan").press("Enter");
    await see(finish).toHaveText("Spring 2027");
    await see(capacity).toHaveValue("2");
    await see(page.getByLabel("Foundations complete")).not.toBeChecked();
    await button("Undo").click();
    await see(finish).toHaveText("Fall 2027");
    await see(capacity).toHaveValue("1");
    await button("Edit Foundations").click();
    await page.getByLabel("Availability known").uncheck();
    await button("Save course").click();
    await see(page.locator("[data-verdict]")).toHaveText("Unknown");
    await see(compare).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally{await browser.close();await pair.stop()}
});

test("an impossible cycle can stay late under every single change, with long names on a small screen",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:320,height:660}});
    page.setDefaultTimeout(4000);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    await page.goto(pair.url);
    await click("Examples");
    await page.getByRole("button",{name:/Graduation plan/}).click();
    await click("Edit Foundations");
    await page.getByLabel("Requires Capstone").check();
    await page.getByLabel("Course name",{exact:true}).fill("M".repeat(64));
    await click("Save course");
    await click("Edit Capstone");
    await page.getByLabel("Offered Spring 2027").uncheck();
    await click("Save course");
    await see(page.locator("[data-blocker]")).toContainText("cycle");
    await click("Compare schedules");
    const dialog=page.getByRole("dialog");
    await see(dialog).toContainText("No schedule in range");
    await see(dialog).toContainText("None of these single changes meets the target");
    await layout(page,"cycle options");
    await scan(page,"cycle options");
    await click("Close");
    await see(page.locator("[data-blocker]")).toContainText("cycle");
  }finally{await browser.close();await pair.stop()}
});

test("the first working option stays visible in the longest possible list and names its assumption",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(4500);
    const btn=(name:string)=>page.getByRole("button",{name,exact:true});
    const click=async(name:string)=>btn(name).click();
    await page.goto(pair.url);
    await click("Examples");
    await page.getByRole("button",{name:/Graduation plan/}).click();
    await click("Edit Foundations");
    await page.getByLabel("Offered Spring 2027").check();
    await click("Save course");
    await click("Edit Capstone");
    await page.getByLabel("Requires Foundations").uncheck();
    await click("Save course");
    for (let i=3;i<=8;i++){
      await click("Add course");
      await page.getByLabel("Course name",{exact:true}).fill("Workshop "+i);
      await page.getByLabel("Offered Spring 2027").check();
      await click("Save course");
    }
    await page.getByRole("combobox",{name:"Courses per term",exact:true}).selectOption("1");
    await click("Compare schedules");
    const list=page.getByRole("dialog").getByRole("radio");
    await see(list).toHaveCount(15);
    await see(list.nth(6)).toBeChecked();
    await see(list.nth(6)).toBeInViewport({ratio:1,timeout:1000});
    await see(page.locator("[data-option-answer]")).toContainText("8 courses per term");
    await list.nth(6).press("ArrowDown");
    await see(page.locator("[data-option-answer]")).toContainText("Foundations already complete");
    await list.nth(7).press("ArrowUp");
    await click("Try in plan");
    await see(page.locator("[data-earliest]")).toHaveText("Spring 2027");
    await see(page.getByRole("combobox",{name:"Courses per term",exact:true})).toHaveValue("8");
    await click("Undo");
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
  }finally{await browser.close();await pair.stop()}
});
