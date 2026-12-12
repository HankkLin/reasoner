import { expect,test } from "vitest";
import { expect as see } from "@playwright/test";
import { parseRule } from "../server/language.ts";
import { openBrowser,testPreview } from "./support.ts";
import { layout,scan } from "./accessibility.ts";
import { trackErrors } from "./journey.ts";

const rule="When Gold expires, remove all Gold benefits.";
const written="Lifetime grants: Film. Gold grants: Film, Chat. "+rule+" Cancellation stops renewal. Never revoke lifetime access.";

test("each sentence has a role even when the proposal omits a guarantee or adds an exception",()=>{
  const interpret=(text:string)=>parseRule({domain:"membership",text});
  expect(interpret(rule).clauses.map(c=>c.kind)).toEqual(["expiry"]);
  expect(interpret(written).clauses.map(c=>c.kind)).toEqual(["grants","grants","expiry","renewal","promise"]);
  const unsupported=interpret(written+" Unless the account has been paused.");
  expect(unsupported.supported).toBe(false);
  expect(unsupported.issues.join(" ")).toContain("paused");
  expect(interpret("When Gold ends, remove Gold-only benefits, but protect lifetime access.").clauses
    .map(c=>c.kind)).toEqual(["expiry","promise"]);
});

test.each([390,1280])("review the source, assumptions and edited facts at %spx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    const errors=trackErrors(page);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const modal=page.getByRole("dialog");
    const draft=page.getByLabel("Proposed rule");
    page.setDefaultTimeout(4000);
    await page.goto(pair.url);
    await draft.fill(rule);
    await button("Review rule").click();
    await button("How this was read").press("Enter",{timeout:1600});
    await see(modal).toContainText("When Gold expires");
    await see(modal).toContainText("Remove all benefits associated with Gold");
    await see(modal).toContainText("Assumptions");
    await see(modal).toContainText("Sample benefits");
    await see(modal).toContainText("active purchases");
    await see(modal).toContainText("paid period");
    await layout(page,"interpretation");
    await scan(page,"interpretation");
    await page.keyboard.press("Escape");
    await see(button("How this was read")).toBeFocused();
    await button("Edit rule").click();
    await draft.fill(written);
    await button("Review rule").click();
    await page.getByLabel("At expiry").selectOption("membership-only-v1");
    await page.getByLabel("Lifetime grants",{exact:true}).fill("Film, Volume");
    await button("How this was read").click();
    await see(modal.locator("[data-clause]")).toHaveCount(5);
    await see(modal.locator('[data-clause="promise"]')).toContainText("Never revoke lifetime access");
    await see(modal.locator('[data-clause="renewal"]')).toContainText("Cancellation stops renewal");
    await see(modal).not.toContainText("Sample benefits");
    const edited=modal.locator("[data-overrides]");
    await see(edited).toContainText("Remove only Gold grants");
    await see(edited).toContainText("Film, Volume");
    await see(modal).toContainText("Film and Chat");
    await scan(page,"edited interpretation");
    await page.keyboard.press("Escape");
    await button("Confirm and replay").click();
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await button("See evidence").click();
    await see(modal).toContainText("Changed in review");
    await see(modal).toContainText("Remove only Gold grants");
    await page.keyboard.press("Escape");
    await button("Edit rule").click();
    await draft.fill(written+" Unless the user is away.");
    await button("Review rule").click();
    await see(page.getByRole("alert")).toContainText("Unless the user is away");
    await see(button("Confirm and replay")).toBeDisabled();
    await see(button("How this was read")).toHaveCount(0);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},90_000);

test("a response for another draft cannot feed the confirmation fields",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage();
    page.setDefaultTimeout(5000);
    await page.route("**/api/parse",route=>route.fulfill({json:parseRule({domain:"membership",text:written})}));
    await page.goto(pair.url);
    await page.getByLabel("Proposed rule").fill(rule);
    await page.getByRole("button",{name:"Review rule"}).click();
    await see(page.getByRole("alert")).toContainText("current proposal",{timeout:1300});
    await see(page.getByRole("button",{name:"Confirm and replay"})).toBeDisabled();
    await see(page.getByLabel("Gold grants",{exact:true})).toHaveCount(0);
  }finally{await browser.close();await pair.stop()}
});
