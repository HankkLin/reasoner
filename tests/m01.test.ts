import { expect, test } from "vitest";
import { openBrowser, testPreview } from "./support.ts";
import { startDev } from "../scripts/dev.ts";

test("independent frontend + API pairs match and stable survives development shutdown", async () => {
  const stable = await testPreview();
  const dev = await startDev(0, 0);
  const browser = await openBrowser();
  try {
    const channel = process.env.BROWSER_CHANNEL;
    const engine = browser.browserType().name();
    console.log("Browser engine", engine, browser.version());
    expect(engine).toBe(channel === "firefox" || channel === "webkit" ? channel : "chromium");
    expect(dev.version).not.toEqual(stable.version);
    const tab = await browser.newPage();
    const errors: string[] = [];
    tab.on("pageerror", e => errors.push(e.message));
    tab.on("response", r => {
      if (r.status() >= 400) errors.push(r.status() + " " + new URL(r.url()).pathname);
    });
    for (const pair of [dev, stable]) {
      await tab.goto(pair.url);
      expect(errors).toEqual([]);
      await tab.getByText("Connected", {exact: true}).waitFor({ timeout: 5000 });
      expect(errors).toEqual([]);
      expect(await tab.locator("[data-version]").getAttribute("data-version")).toBe(pair.version);
      expect(await (await fetch(pair.api + "/api/health")).json()).toEqual({version: pair.version, ok: true});
    }
    await dev.stop();
    await expect(fetch(dev.url)).rejects.toThrow();
    await expect(fetch(dev.api + "/api/health")).rejects.toThrow();
    await tab.reload();
    await tab.getByText("Connected", {exact: true}).waitFor();
    expect(errors).toEqual([]);
    expect((await fetch(stable.api + "/api/health")).ok).toBe(true);
  } finally {
    await browser.close();
    await dev.stop();
    await stable.stop();
  }
});
