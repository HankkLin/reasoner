import { readFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { openBrowser, testPreview } from "../tests/support.ts";
import { apiVersion, type WhopPage } from "../server/whop.ts";
import { digest } from "../server/proof.ts";
import { revision } from "./release.ts";

const pair = await testPreview();
const browser = await openBrowser();
try {
  const page = await browser.newPage();
  await page.goto(pair.url);
  await page.getByRole("button", {name: "Review rule"}).click();
  const response = page.waitForResponse(r => r.url().endsWith("/api/whop/products"), {timeout: 8000});
  const start = performance.now();
  await page.getByRole("button", {name:"Browse Whop"}).click();
  const seen = await response;
  const live: WhopPage = await seen.json();
  if (!live.ok) throw Error("Public catalog check outstanding: " + live.reason);
  if (seen.request().method() !== "GET" || !live.items.length || live.source !== "public" ||
    live.apiVersion !== apiVersion) throw Error("Missing public or version evidence");
  const rows = page.locator("[data-product]");
  await rows.first().waitFor();
  if (await rows.count() !== live.items.length) throw Error("Rendered row count mismatch");
  const normalize = (s: string) => s.replace(/\s+/g, " ").trim();
  for (const [i, item] of live.items.entries()) {
    const rendered = normalize(await rows.nth(i).innerText());
    if (![item.title, item.billing, ...item.experiences].every(s => rendered.includes(normalize(s)))) {
      throw Error("Catalog presentation differs from public response");
    }
  }
  const inputs = ["server/whop.ts", "client/Catalog.tsx"];
  const receipt = {
    asOf: live.asOf, revision: revision(), clean: !execFileSync("git", ["status", "--porcelain"]).length,
    apiVersion, source: live.source, response: seen.status(),
    productsRendered: live.items.length, experienceLabels: live.items.flatMap(i => i.experiences).length,
    elapsedMs: Math.round(performance.now() - start),
    files: Object.fromEntries(await Promise.all(inputs.map(async file =>
      [file, digest((await readFile(file, "utf8")).replaceAll("\r\n", "\n"))])))
  };
  const output = join("private", "evidence");
  await mkdir(output, {recursive:true});
  await writeFile(join(output, "public-" + Date.now() + ".json"), JSON.stringify(receipt, null, 2));
  console.log("PASS live public read and Chrome rendering", receipt);
} finally {
  await browser.close();
  await pair.stop();
}
