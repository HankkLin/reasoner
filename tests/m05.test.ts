import { expect, test } from "vitest";
import { expect as see, type Page } from "@playwright/test";
import { openBrowser, testPreview } from "./support.ts";

async function readGrants(page: Page) {
  return page.locator("[data-grant]").evaluateAll(items => items.map(row => [row.getAttribute("data-grant"), row.getAttribute("data-state")]));
}

test("buy, stop renewal, expire, reverse, repair, inspect proof, and undo in the same browser", async () => {
  const pair = await testPreview();
  const browser = await openBrowser();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4500);
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
    await page.goto(pair.url);
    await click("Review rule");
    await click("Confirm and replay");
    const active = page.locator('[aria-current="step"]');
    await see(active).toContainText("Lifetime");
    await page.setViewportSize({ width: 390, height: 844 });
    const tops = await page.locator(".events button").evaluateAll(buttons => buttons.map(b => b.getBoundingClientRect().top));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await see(page.locator(".tracer").first()).toBeHidden();
    await see(page.locator("[data-from]").first()).toBeVisible();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1280, height: 720 });
    await see(page.getByRole("button", { name: "Next step" })).toBeInViewport({ ratio: 1 });
    expect(await readGrants(page)).toEqual([["Lifetime → Course", "active"], ["Pro → Course", "pending"], ["Pro → Chat", "pending"]]);
    await click("Next step");
    const afterBuy = await readGrants(page);
    expect(afterBuy.map(r => r[1])).toEqual(["active", "active", "active"]);
    await click("Next step");
    await see(active).toContainText("renewal");
    await see(page.locator("[data-summary]")).toContainText("paid");
    await click("See evidence");
    await see(page.getByRole("dialog")).toContainText("Grants removed · None");
    await page.keyboard.press("Escape");
    expect(await readGrants(page)).toEqual(afterBuy);
    await click("Next step");
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await see(page.getByRole("button", { name: "Repair rule" })).toBeInViewport({ ratio: 1 });
    const failure = await readGrants(page);
    await see(page.locator('[data-from="3"]')).toHaveCount(3);
    expect(failure.map(r => r[1])).toEqual(["lost", "ended", "ended"]);
    await click("Previous step");
    await see(page.locator('[data-from="2"]')).toHaveCount(2);
    expect(await readGrants(page)).toEqual(afterBuy);
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await click("Next step");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    expect((await readGrants(page)).map(r => r[1])).toEqual(["active", "ended", "ended"]);
    await click("View proof");
    await see(page.getByRole("dialog")).toContainText("one user");
    await see(page.getByRole("dialog")).toContainText("revokeIdempotent");
    await page.keyboard.press("Escape");
    await click("Undo repair");
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    expect(await readGrants(page)).toEqual(failure);
    await click("Edit rule");
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally { await browser.close(); await pair.stop(); }
});
