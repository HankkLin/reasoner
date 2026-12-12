import { expect as see } from "@playwright/test";
import { openBrowser, testPreview } from "./support.ts";
import { expect, test } from "vitest";
import { analyzeDegree, validateSchedule } from "../server/graduation.ts";
import { bruteForce, course, plan } from "./degree-cases.ts";

test("May 2027 is blocked until spring 2028, then feasible when the prerequisite is already complete", () => {
  const input = plan();
  const late = analyzeDegree(input);
  expect(late).toMatchObject({verdict:"Conflict", earliest:2, schedule:[[],["Foundations"],["Capstone"]]});
  expect(late.explanation).toMatch(/Foundations.*Fall 2027.*Capstone.*Spring 2028/);
  expect(validateSchedule(input, late.schedule)).toBe(true);
  input.facts.courses[0].completed = true;
  expect(analyzeDegree(input)).toMatchObject({verdict:"Possible", earliest:0, schedule:[["Capstone"],[],[]]});
  input.facts.courses[1].completed = true;
  expect(analyzeDegree(input)).toMatchObject({verdict:"Possible",earliest:-1});
});

test("counterexamples cover strict ordering, cycles, horizon, completion, capacity and unknown facts", () => {
  const cycle = plan([course("A",[0,1],["B"]), course("B",[1,2],["A"])]);
  expect(analyzeDegree(cycle).explanation).toMatch(/cycle/i);
  expect(analyzeDegree(cycle).verdict).toBe("Conflict");
  cycle.facts.courses[0].completed = true;
  expect(analyzeDegree(cycle).earliest).toBe(1);
  expect(analyzeDegree(plan([course("A",[2]), course("B",[2],["A"]) ]))).toMatchObject({verdict:"Conflict",earliest:null});
  expect(analyzeDegree(plan([course("A",[])]))).toMatchObject({verdict:"Conflict",earliest:null});
  expect(analyzeDegree(plan([course("A",null)] )).verdict).toBe("Unknown");
  expect(analyzeDegree(plan([course("A",null,[],true)] )).earliest).toBe(-1);
  expect(analyzeDegree(plan([course("A",[0],["missing"])] )).verdict).toBe("Unknown");
  expect(analyzeDegree(plan(),0).verdict).toBe("Unknown");
  expect(analyzeDegree(plan([course("A",[0,1]),course("B",[0])],1,0))).toMatchObject({verdict:"Conflict",earliest:1,schedule:[["B"],["A"],[]]});
  const blocked = plan([course("A",[0]), course("B",[0])],1,2);
  expect(analyzeDegree(blocked).explanation).toMatch(/capacity|limit/i);
  blocked.rules.capacity = 2;
  expect(analyzeDegree(blocked).earliest).toBe(0);
});

test("the schedule checker rejects fabricated witnesses", () => {
  for (const fake of [[[],[],[]], [["Foundations"],[],["Capstone"]], [[],["Capstone","Foundations"],[]],
    [[],["Foundations"],["Capstone","Capstone"]], [[],["Foundations"],["missing"]]]) {
    expect(validateSchedule(plan(), fake)).toBe(false);
  }
  expect(validateSchedule(plan([course("A",[0]), course("B",[0])],1),[["A","B"],[],[]])).toBe(false);
});

test("2,000 generated plans agree with brute force including cycles, missing slots and tight deadlines", () => {
  let state = 112358;
  function pick(n: number) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor(state / 4294967296 * n);
  }
  let possible = 0, late = 0, impossible = 0;
  for (let i=0; i<2000; i++) {
    const n = 1+pick(5);
    const t = 1+pick(4);
    const names = Array.from({length:n},(_,j) => "C"+j);
    const courses = names.map(name => course(name,
      Array.from({length:t},(_,j) => j).filter(() => pick(3)>0),
      names.filter(other => name !== other && pick(6) === 0), pick(6)===0));
    const data = plan(courses, 1+pick(3), pick(t), t);
    const result = analyzeDegree(data);
    const actual = bruteForce(data);
    if (actual === null) impossible++;
    else if (actual > data.rules.target) late++;
    else possible++;
    if (actual !== result.earliest || result.verdict !== (actual !== null && actual <= data.rules.target ? "Possible" : "Conflict") ||
      (actual !== null && !validateSchedule(data, result.schedule))) throw Error(JSON.stringify({i, data, actual, result}));
  }
  expect(Math.min(possible,late,impossible)).toBeGreaterThan(40);
  console.log("brute force reference", {possible,late,impossible});
});

test("maximum size stays within the local budget, oversized or unsorted input stays unknown", () => {
  const all = Array.from({length:8}, (_, i) => course("E" + i, [0,1,2,3,4,5]));
  const input = plan(all, 2, 3, 6);
  const start = performance.now();
  const solved = analyzeDegree(input);
  expect(solved.earliest).toBe(3);
  expect(solved.visited).toBeLessThanOrEqual(7 * 256);
  expect(performance.now()-start).toBeLessThan(500);
  expect(analyzeDegree(plan([...all,course("overflow",[0])])).verdict).toBe("Unknown");
  input.facts.terms.reverse();
  expect(analyzeDegree(input).verdict).toBe("Unknown");
});

test("playable graduation plan recalculates completion, missing facts and a different requirement", async () => {
  const pair = await testPreview();
  const browser = await openBrowser();
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(4500);
    const click = (name:string) => page.getByRole("button",{name,exact:true}).click();
    await page.goto(pair.url);
    await click("Examples");
    await page.getByRole("button",{name:/Graduation plan/}).click();
    const end = page.locator("[data-earliest]");
    const verdict = page.locator("[data-verdict]");
    await see(end).toHaveText("Spring 2028");
    await see(verdict).toHaveText("Conflict");
    await see(page.locator("[data-blocker]")).toContainText("Fall 2027");
    await page.getByRole("checkbox",{name:"Foundations complete"}).check();
    await see(end).toHaveText("Spring 2027");
    await see(verdict).toHaveText("Possible");
    await click("Undo");
    await see(end).toHaveText("Spring 2028");
    await page.getByLabel("Target term").selectOption("2");
    await see(verdict).toHaveText("Possible");
    await click("Reset");
    await click("Edit Foundations");
    await page.getByLabel("Availability known").uncheck();
    await click("Save course");
    await see(verdict).toHaveText("Unknown");
    await see(end).toHaveCount(0);
    await click("Reset");
    await click("Add course");
    await page.getByLabel("Course name").fill("Fieldwork");
    await page.getByLabel("Offered Fall 2028").check();
    await page.getByLabel("Requires Capstone").check();
    await click("Save course");
    await see(end).toHaveText("Fall 2028");
    await click("Why this date");
    await see(page.getByRole("dialog")).toContainText("separate prerequisite");
    await page.keyboard.press("Escape");
    await click("Edit Fieldwork");
    await click("Remove course");
    await see(end).toHaveText("Spring 2028");
    await click("Undo");
    await see(end).toHaveText("Fall 2028");
  } finally { await browser.close(); await pair.stop(); }
});
