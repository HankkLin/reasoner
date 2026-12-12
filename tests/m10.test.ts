import { expect, test } from "vitest";
import { handle } from "../server/api.ts";
import { expect as see } from "@playwright/test";
import { trackErrors } from "./journey.ts";
import { openBrowser, testPreview } from "./support.ts";

function local(domain: string, facts: object, rules: object) {
  return { domain, facts, rules, assumptions: ["local-illustration"], provenance: { source: "local" }, confirmed: true };
}

async function calculate(input: unknown) {
  const response = await handle(new Request("http://localhost/api/analyze", {
    method:"POST", body:JSON.stringify(input)
  }), { version:"test", releaseDir:"", privateDir:"" });
  expect(response.status).toBe(200);
  return response.json();
}

const eligibility = local("string", { degree:"2027-05" }, { first:"2027-12", last:"2028-05" });
const split = local("bilt", { totalCents:19800, people:3 }, { capCents:6000 });
const placement = local("peri", { students:7 }, { slots:5 });
const renewal = local("netlify", { priceCents:10000, discount:20 }, { preserve:false });
const refund = local("vert", { purchase:"2027-03-01", delivery:"2027-03-06" }, { days:14, basis:"purchase" });

test.each([
  [eligibility, {offsetMonths:-7}, {offsetMonths:0}],
  [split, {shareCents:6600, overCents:600}, {shareCents:6600, overCents:0}],
  [placement, {placed:5, waiting:2}, {placed:7, waiting:0}],
  [renewal, {promisedCents:8000, renewalCents:10000}, {promisedCents:8000, renewalCents:8000}],
  [refund, {example:"2027-03-16", promisedThrough:"2027-03-20", proposedThrough:"2027-03-15"}, {example:null, proposedThrough:"2027-03-20"}]
] as const)("a calculated conflict and a reversible valid repair for $domain", async (input, before, after) => {
  const original = await calculate(input);
  expect(original).toMatchObject({ verdict:"Conflict", witness:before });
  expect(original.supportingRules.length).toBeGreaterThan(0);
  expect(original.evidence).toContain("Local");
  expect(original.repair.input.domain).toBe(input.domain);
  expect(await calculate(original.repair.input)).toMatchObject({ verdict:"Possible", witness:after });
  expect(await calculate(input)).toEqual(original);
  expect(await calculate({...input, confirmed:false})).toMatchObject({verdict:"Unknown"});
  expect(await calculate({...input, facts:{}})).toMatchObject({verdict:"Unknown"});
  expect(await calculate({...input, provenance:{source:"live"}})).toMatchObject({verdict:"Unknown"});
});

test("eligibility uses an inclusive month range and handles either side and inverted windows", async () => {
  const check = (degree: string) => calculate({...eligibility,facts:{degree}});
  expect(await check("2028-05")).toMatchObject({verdict:"Possible",witness:{offsetMonths:0}});
  expect(await check("2029-01")).toMatchObject({verdict:"Conflict",witness:{offsetMonths:8},repair:{input:{facts:{degree:"2028-05"}}}});
  expect(await check("2027-13")).toMatchObject({verdict:"Unknown"});
  expect(await calculate({...eligibility, rules:{first:"2029-01",last:"2028-12"}})).toMatchObject({verdict:"Unknown"});
});

test("equal shares require whole cents, even at the cap and at a zero cap", async () => {
  const check = (totalCents:number, people:number, capCents:number) =>
    calculate(local("bilt",{totalCents,people},{capCents}));
  expect(await check(4076,4,1019)).toMatchObject({verdict:"Possible",witness:{shareCents:1019}});
  expect(await check(10,2,0)).toMatchObject({verdict:"Conflict",witness:{shareCents:5,overCents:5}});
  const thirds = await check(1000,3,500);
  expect(thirds).toMatchObject({verdict:"Conflict",witness:{shareCents:null,remainderCents:1}});
  expect((await calculate(thirds.repair.input)).verdict).toBe("Possible");
  for (const args of [[3.2,1,5],[-1,2,10],[200,0,500],[200,5,-6]]) {
    expect((await check(args[0], args[1], args[2])).verdict).toBe("Unknown");
  }
});

test("placements produce a distinct seat per student, including surplus and zero slots", async () => {
  for (const [students,slots] of [[4,12],[10,0],[1,1],[11,7],[100,89]]) {
    const result = await calculate(local("peri",{students},{slots}));
    const seats = Math.min(students, slots);
    expect(result.witness).toMatchObject({placed:seats,waiting:students-seats,empty:slots-seats});
    expect(result.witness.assignments).toEqual(Array.from({length:seats},(_,i)=>[i+1,i+1]));
  }
});

test("renewal rounds the final charge once and a zero discount introduces no discrepancy", async () => {
  for (const [priceCents,discount,expected] of [[4999,25,3749],[1,50,1],[1500,0,1500],[199,100,0]]) {
    const result = await calculate(local("netlify",{priceCents,discount},{preserve:false}));
    expect(result.witness.promisedCents).toEqual(expected);
    expect(result.verdict).toBe(priceCents === expected ? "Possible" : "Conflict");
  }
});

test("refund example is the first separating day on or after delivery across leap days and long delays", async () => {
  const check = (purchase:string,delivery:string,days:number) =>
    calculate(local("vert",{purchase,delivery},{days,basis:"purchase"}));
  expect(await check("2028-02-27","2028-02-28",1)).toMatchObject({verdict:"Conflict",witness:{example:"2028-02-29"}});
  expect((await check("2027-12-01","2028-01-10",3)).witness.example).toBe("2028-01-10");
  expect((await check("2027-12-31","2027-12-31",0)).verdict).toBe("Possible");
  expect((await check("2027-02-29","2027-03-01",7)).verdict).toBe("Unknown");
  expect((await check("2027-02-28","2027-02-20",10)).verdict).toBe("Unknown");
});

test("each local illustration calculates the sample, shows its rule, repairs, accepts new facts and reverses edits", async () => {
  const pair = await testPreview();
  const browser = await openBrowser();
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    const errors = trackErrors(page);
    page.setDefaultTimeout(4500);
    const click = (name:string) => page.getByRole("button",{name,exact:true}).click();
    await page.goto(pair.url);
    const check = async (title:string,verdict:string) => {
      await see(page.locator("[data-result]")).toHaveText(title);
      await see(page.locator("[data-verdict]")).toHaveText(verdict);
    };
    for (const [example,initial,repair,fixed,field,value,changed,verdict] of [
      ["Internship eligibility","7 months early","Try December 2027","In the window","Degree month","2029-02","9 months late","Conflict"],
      ["Shared payment","$66.00 each","Raise cap to $66.00","$66.00 each","Bill total (USD)","120.30","$40.10 each","Possible"],
      ["Student placements","2 students waiting","Add 2 slots","Everyone placed","Students","14","9 students waiting","Conflict"],
      ["Plan renewal","$20.00 extra","Keep the 20% discount","Rate honored","List price (USD)","64.99","$13.00 extra","Conflict"],
      ["Refund window","Mar 16, 2027","Count from delivery","Deadlines match","Delivery date","2027-03-22","Mar 22, 2027","Conflict"]
    ]) {
      await click("Examples");
      await page.getByRole("button",{name:new RegExp(example)}).click();
      await check(initial,"Conflict");
      await click("See evidence");
      await see(page.getByRole("dialog")).toContainText("Local illustration");
      await page.keyboard.press("Escape");
      await click(repair);
      await check(fixed,"Possible");
      await click("Undo");
      await check(initial,"Conflict");
      await page.getByLabel(field,{exact:true}).fill(value);
      await see(page.locator("[data-verdict]")).toHaveCount(0);
      await click("Recalculate");
      await check(changed,verdict);
      await click("Undo");
      await check(initial,"Conflict");
      await see(page.getByLabel(field,{exact:true})).not.toHaveValue(value);
      await click(repair);
      await check(fixed,"Possible");
      await click("Reset");
      await check(initial,"Conflict");
      await see(page.getByRole("button",{name:"Undo",exact:true})).toBeDisabled();
    }
    expect(errors).toEqual([]);
  } finally { await browser.close(); await pair.stop(); }
});

test("membership and graduation also calculate unfamiliar facts and undo without using the original outcome", async () => {
  const pair = await testPreview();
  const browser = await openBrowser();
  try {
    const page = await browser.newPage();
    const errors = trackErrors(page);
    const click = (name:string) => page.getByRole("button",{name,exact:true}).click();
    const verdict = page.locator("[data-verdict]");
    await page.goto(pair.url);
    await page.getByLabel("Proposed rule").fill("When Workshop expires, drop all Workshop benefits.");
    await click("Review rule");
    await page.getByLabel("Lifetime grants").fill("Notebooks, Studio");
    await page.getByRole("textbox",{name:"Workshop grants"}).fill("Critique, Notebooks");
    await click("Confirm and replay");
    for (let i=0;i<3;i++) await click("Next step");
    const book = page.locator('[data-grant="Lifetime → Notebooks"]');
    await see(book).toHaveAttribute("data-state","lost");
    await see(verdict).toHaveText("Conflict");
    await click("Repair rule");
    await see(verdict).toHaveText("Verified");
    await see(book).toHaveAttribute("data-state","active");
    await see(page.locator('[data-grant="Workshop → Critique"]')).toHaveAttribute("data-state","ended");
    await click("Undo repair");
    await see(book).toHaveAttribute("data-state","lost");
    await click("Examples");
    await page.getByRole("button",{name:/Graduation plan/}).click();
    const date = page.locator("[data-earliest]");
    await see(date).toHaveText("Spring 2028");
    await click("Edit Capstone");
    await page.getByLabel("Offered Spring 2028").uncheck();
    await click("Save course");
    await see(date).toHaveText("Spring 2029");
    await page.getByLabel("Target term").selectOption("4");
    await see(verdict).toHaveText("Possible");
    await click("Undo");
    await see(verdict).toHaveText("Conflict");
    await click("Undo");
    await see(date).toHaveText("Spring 2028");
    expect(errors).toEqual([]);
  } finally { await browser.close(); await pair.stop(); }
});
