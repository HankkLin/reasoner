import { expect, test } from "vitest";
import { expect as see } from "@playwright/test";
import { activate } from "../scripts/release.ts";
import { openBrowser, testBuild, testPreview } from "./support.ts";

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
    await a.getByRole("link", { name: "Use latest preview" }).click();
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
    await a.getByRole("link", { name: "Use latest preview" }).click();
    await see(a.locator("[data-version]")).toHaveAttribute("data-version", pair.version);
    expect(() => activate(pair.root, "absent")).toThrow();
  } finally { await browser.close(); await pair.stop(); }
});
