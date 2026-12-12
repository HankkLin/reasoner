import { expect, test } from "vitest";
import { openBrowser, testPreview } from "./support.ts";
import { startDev } from "../scripts/dev.ts";

test("independent frontend + API pairs match and stable survives development shutdown", async () => {
  const stable = await testPreview();
  const dev = await startDev(0, 0);
  const browser = await openBrowser();
  try {
    expect(dev.version).not.toEqual(stable.version);
    const tab = await browser.newPage();
    for (const pair of [dev, stable]) {
      await tab.goto(pair.url);
      await tab.getByText("Connected", {exact: true}).waitFor();
      expect(await tab.locator("[data-version]").getAttribute("data-version")).toBe(pair.version);
      expect(await (await fetch(pair.api + "/api/health")).json()).toEqual({version: pair.version, ok: true});
    }
    await dev.stop();
    await expect(fetch(dev.url)).rejects.toThrow();
    await expect(fetch(dev.api + "/api/health")).rejects.toThrow();
    await tab.reload();
    await tab.getByText("Connected", {exact: true}).waitFor();
    expect((await fetch(stable.api + "/api/health")).ok).toBe(true);
  } finally {
    await browser.close();
    await dev.stop();
    await stable.stop();
  }
});
