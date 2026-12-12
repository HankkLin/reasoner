import { expect as see } from "@playwright/test";
import { openBrowser, testPreview } from "./support.ts";
import { expect, test } from "vitest";
import { broad, narrow, blocked } from "./language-cases.ts";
import { parseRule } from "../server/language.ts";
import { analyzeMembership } from "../server/membership.ts";
import { example } from "./member-cases.ts";

for (const [texts, expiry] of [[broad, "associated"], [narrow, "membership-only-v1"]] as const) {
  test.each(texts)("extracts target and " + expiry + " from %s", text => {
    const parsed = parseRule({ domain: "membership", text });
    const target = text.match(/Premium|Plus|Gold/)?.[0] ?? "Pro";
    expect(parsed).toMatchObject({ supported: true, text, issues: [], values: { expiry, target } });
    expect(parsed.clauses.length).toBeGreaterThan(0);
  });
}
test.each(blocked)("blocks unresolved language %s", text => {
  const parsed = parseRule({ domain: "membership", text });
  expect(parsed.supported).toBe(false);
  expect(parsed.issues.length).toBeGreaterThan(0);
});

test.each([
  ["graduation", "I want to graduate by May 2027.", { month: 5, year: 2027 }],
  ["graduation", "Finish by December 2028", { month: 12, year: 2028 }],
  ["peri", "Assign seven students to five slots.", { students: 7, slots: 5 }],
  ["peri", "Place 12 students in 8 slots.", { students: 12, slots: 8 }],
  ["bilt", "Split $198 equally among 3 people with a $60 cap.", { total: 198, people: 3, cap: 60 }],
  ["bilt", "Divide 75.50 evenly between two people with a 40 cap.", { total: 75.5, people: 2, cap: 40 }],
  ["vert", "Allow refunds within 14 days of delivery.", { days: 14, basis: "delivery" }],
  ["vert", "Refunds within 30 days of purchase", { days: 30, basis: "purchase" }]
] as const)("extracts typed facts for %s from %s", (domain, text, values) => {
  expect(parseRule({domain, text})).toMatchObject({supported: true, values});
});

test("bad dates, excessive text, zero people, extra conditions and invalid types fail closed", () => {
  for (const raw of [{domain:"graduation",text:"Graduate by 2027"}, {domain:"graduation",text:"Graduate by May 2027 unless I fail."},
    {domain:"bilt",text:"Split $198 equally among 0 people with a $60 cap."},
    {domain:"membership",text:"a".repeat(1201)}, {domain:"membership",text:42}, null]) {
    expect(parseRule(raw).supported).toBe(false);
  }
});

test("a confirmed flag cannot override an unsupported or contradictory source", async () => {
  for (const proposal of [...blocked, "When Gold expires, remove all Gold perks."]) {
    const result = await analyzeMembership({ ...example(), proposal }, ".");
    expect(result.verdict).toBe("Unknown");
  }
  const supported = await analyzeMembership({ ...example(), proposal: broad[1] }, ".");
  expect(supported.verdict).toBe("Conflict");
});

test("paraphrase, review, change scope, invalidate results and block ambiguous confirmation", async () => {
  const pair = await testPreview();
  const browser = await openBrowser();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
    await page.goto(pair.url);
    const editor = page.getByRole("textbox", {name:"Proposed rule"});
    const para = "Once Pro ends, take away every Pro perk.";
    await editor.fill(para);
    await click("Review rule");
    await see(page.locator("main")).toContainText(para);
    await see(page.getByLabel("At expiry")).toHaveValue("associated");
    await click("Confirm and replay");
    await page.getByRole("button", {name:/Pro expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await click("Edit rule");
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await click("Review rule");
    await page.getByLabel("At expiry").selectOption("membership-only-v1");
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await click("Confirm and replay");
    await page.getByRole("button", {name:/Pro expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await click("Edit rule");
    await editor.fill(para + " Unless something changes.");
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("Unless something changes");
    await see(page.getByRole("button", {name:"Confirm and replay"})).toBeDisabled();
    await see(page.locator("[data-verdict]")).toHaveCount(0);
  } finally { await browser.close(); await pair.stop(); }
});
