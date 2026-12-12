import { expect, test } from "vitest";
import { parseRule } from "../server/language.ts";
import { analyzeMembership } from "../server/membership.ts";
import { example } from "./member-cases.ts";
import { openBrowser, testPreview } from "./support.ts";
import { expect as see, type Browser, type Page } from "@playwright/test";
import { beforeAll, afterAll } from "vitest";
import { trackErrors } from "./journey.ts";

let browser:Browser;
let pair:Awaited<ReturnType<typeof testPreview>>;
beforeAll(async()=>{
  pair=await testPreview();
  browser=await openBrowser();
});
afterAll(async()=>{ await browser?.close(); await pair?.stop(); });

async function session(check:(page:Page,click:(name:string)=>Promise<void>)=>Promise<void>) {
  const page=await browser.newPage();
  page.setDefaultTimeout(4500);
  const errors=trackErrors(page);
  try {
    await page.goto(pair.url);
    expect(await page.evaluate(()=>localStorage.length+sessionStorage.length)).toBe(0);
    await check(page,name=>page.getByRole("button",{name,exact:true}).click());
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}

test.each([
  "When Atlas expires, remove only @ grants.",
  "When Atlas expires, remove @-only perks.",
  "At Atlas expiry, remove @ benefits.",
  "When its membership expires, remove all benefits.",
  "When any subscription expires, remove all benefits.",
  "If either plan ends, remove all its benefits.",
  "When every plan ends, remove all benefits."
])("unresolved plan references cannot imply a machine-checked rule: %s", async proposal=>{
  const parsed=parseRule({domain:"membership",text:proposal});
  expect(parsed.supported).toBe(false);
  const data=example("Archive",parsed.values.target ?? "Atlas");
  expect(await analyzeMembership({...data,proposal},".")).toMatchObject({verdict:"Unknown",proof:null,frames:[]});
});

test("two text encodings of the same benefit have the same entitlement and spelling in a replay",async()=>{
  const item=example("Lifetime","Atlas","Café","Office hours");
  item.facts.products[1].benefits[0]="Cafe\u0301";
  const original=await analyzeMembership(item,".");
  expect(original.verdict).toBe("Conflict");
  expect(original.frames.at(-1)?.lost).toEqual(["Café"]);
  item.facts.products[1].benefits.push("Café");
  expect((await analyzeMembership(item,".")).verdict).toBe("Unknown");
});

test("a visually hidden character or drift in capitalization cannot silently remove overlap",async()=>{
  for(const alias of ["Caf\u200bé","CAFÉ","Caf\u202Eé","Caf\u2066é"]) {
    const item=example("Lifetime","Atlas","Café","Office hours");
    item.facts.products[1].benefits[0]=alias;
    expect(await analyzeMembership(item,".")).toMatchObject({verdict:"Unknown",proof:null});
  }
});

test("typed Unicode benefits survive confirmation, the check and repair without a false negative",async()=>{
  await session(async(page,click)=>{
    const field = (name:string)=>page.getByRole("textbox",{name,exact:true});
    await field("Proposed rule").fill("When Atlas expires, remove only @ grants.");
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("@ grants");
    await see(page.getByRole("button",{name:"Confirm and replay"})).toBeDisabled();
    await click("Revise proposal");
    await field("Proposed rule").fill("When Atlas expires, remove all Atlas benefits. Keep lifetime access.");
    await click("Review rule");
    await field("Lifetime grants").fill("Café, Workbook");
    await field("Atlas grants").fill("Caf\u200bé, Office hours");
    await see(page.getByRole("button",{name:"Confirm and replay"})).toBeDisabled();
    await field("Atlas grants").fill("Cafe\u0301, Office hours");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Atlas expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await see(page.locator('[data-grant="Lifetime → Café"]')).toHaveAttribute("data-state","lost");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await see(page.locator('[data-grant="Lifetime → Café"]')).toHaveAttribute("data-state","active");
    await see(page.locator("[data-summary]")).toContainText("Office hours ends");
  });
});
