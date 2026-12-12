import { expect, test } from "vitest";
import { expect as see } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { activate } from "../scripts/release.ts";
import { openBrowser, testBuild, testPreview } from "./support.ts";

test("keyboard gallery, reversible draft, evidence and feedback persist with the serving revision", async () => {
  const pair = await testPreview();
  const browser = await openBrowser();
  try {
    const page = await browser.newPage();
    // Probe first-load keyboard readiness before React can schedule later work.
    await page.addInitScript(()=>{
      document.addEventListener("DOMContentLoaded",()=>{
        const first=document.querySelector<HTMLAnchorElement>("a[href='#review']");
        document.documentElement.dataset.keyboardReady=String(!!first && !!document.querySelector("nav button"));
      },{once:true});
    });
    await page.goto(pair.url);
    const examples = page.getByRole("button", { name: "Examples", exact: true });
    await see(page.locator("html")).toHaveAttribute("data-keyboard-ready","true",{timeout:1000});
    await page.keyboard.press("Tab");
    await see(page.getByRole("link",{name:"Skip to example"})).toBeFocused();
    await page.keyboard.press("Tab");
    await see(examples).toBeFocused();
    await page.keyboard.press("Enter");
    await see(page.getByRole("heading", { name: "Explore examples" })).toBeVisible();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await see(page.getByRole("button", { name: /Graduation plan/ })).toBeFocused();
    await page.keyboard.press("Space");
    await see(page.getByRole("heading", { name: /graduate/i }).first()).toBeVisible();
    await examples.click();
    await page.getByRole("button", { name: /Membership access/ }).click();
    const rule = page.getByRole("textbox", { name: "Proposed rule" });
    const original = await rule.inputValue();
    await rule.fill("Remove every benefit.");
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await see(rule).toHaveValue(original);
    const evidence = page.getByRole("button", { name: "Why this matters" });
    await evidence.focus();
    await page.keyboard.press("Enter");
    await see(page.getByRole("dialog")).toContainText("Lifetime");
    await page.keyboard.press("Escape");
    await see(evidence).toBeFocused();
    await page.getByRole("button", { name: "Feedback", exact: true }).click();
    await page.getByLabel("Severity").selectOption("major");
    await page.getByLabel("Steps").fill("Open the second example.");
    await page.getByLabel("Expected behavior").fill("See the graduation deadline.");
    await page.getByRole("button", { name: "Save locally" }).click();
    await see(page.getByRole("dialog")).toContainText("Saved on this device");
    const record = JSON.parse(await readFile(join(pair.data, "feedback.jsonl"), "utf8"));
    expect(record).toMatchObject({ revision: pair.version, scenario: "membership", severity: "major",
      steps: "Open the second example.", expected: "See the graduation deadline." });
    expect((await fetch(pair.api + "/api/feedback", { method: "POST", body: JSON.stringify(record) })).status).toBe(400);
    expect((await fetch(pair.api + "/api/feedback")).status).toBe(404);
  } finally { await browser.close(); await pair.stop(); }
});

test("switch one pinned tab to a real new build, preserve the other tab, roll back the default", async () => {
  const pair = await testPreview();
  const browser = await openBrowser();
  try {
    const context = await browser.newContext();
    const [a, b] = await Promise.all([context.newPage(), context.newPage()]);
    await Promise.all([a.goto(pair.url), b.goto(pair.url)]);
    testBuild(pair.root, "next-build");
    activate(pair.root, "next-build");
    await a.getByRole("button", { name: "Preview version" }).click();
    await a.getByRole("link", { name: "Use default preview" }).click();
    await see(a.locator("[data-version]")).toHaveAttribute("data-version", "next-build");
    await b.reload();
    await see(b.locator("[data-version]")).toHaveAttribute("data-version", pair.version);
    const health = (url: string) => fetch(url + "api/health").then(r => r.json());
    expect((await health(b.url())).version).toBe(pair.version);
    expect((await health(a.url())).version).toBe("next-build");
    activate(pair.root, "rollback");
    expect((await health(pair.url + "/")).version).toBe(pair.version);
    await a.reload();
    await see(a.locator("[data-version]")).toHaveAttribute("data-version", "next-build");
    await a.getByRole("button", { name: "Preview version" }).click();
    await a.getByRole("link", { name: "Use default preview" }).click();
    await see(a.locator("[data-version]")).toHaveAttribute("data-version", pair.version);
    expect(() => activate(pair.root, "absent")).toThrow();
  } finally { await browser.close(); await pair.stop(); }
});
