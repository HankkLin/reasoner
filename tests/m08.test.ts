import { expect, test } from "vitest";
import { rename } from "node:fs/promises";
import { join } from "node:path";
import { binaryName } from "../server/proof.ts";
import { openBrowser, testPreview } from "./support.ts";
import { creatorJourney, trackErrors } from "./journey.ts";

test.each([true, false])("fresh creator journey under 90 seconds with Lean available = %s", async verified => {
  const pair = await testPreview();
  const browser = await openBrowser();
  try {
    if (!verified) {
      const path = join(pair.root, "builds", pair.version, "proof", binaryName);
      await rename(path, path + ".disabled");
    }
    const status = await (await fetch(pair.api + "/api/verification")).json();
    expect(status.available).toBe(verified);
    const page = await browser.newPage({viewport:{width:1280, height:720}});
    const errors = trackErrors(page);
    const typed = "After the Pro subscription expires, revoke all Pro access. Keep access until the paid period ends. Preserve independently purchased access.";
    const delay = verified ? 45 : 1;
    const elapsed = await creatorJourney(page, pair.url, {typed, verified, delay, fits:verified});
    expect(elapsed).toBeGreaterThanOrEqual(typed.length * delay);
    console.log("Typed journey (ms)", elapsed, "Lean", verified, "errors", errors.length);
    expect(errors).toEqual([]);
    expect(elapsed).toBeLessThan(90_000);
  } finally { await browser.close(); await pair.stop(); }
}, 105_000);
