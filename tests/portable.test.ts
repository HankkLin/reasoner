import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readFile, readdir, copyFile, mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect as see, type Page } from "@playwright/test";
import { beforeAll, expect, test } from "vitest";
import { openBrowser } from "./support.ts";
import { creatorJourney, trackErrors } from "./journey.ts";
import { layout, scan } from "./accessibility.ts";
import { policyPdf } from "./pdf-cases.ts";
import { portableFile } from "../scripts/release.ts";
import { calculate } from "../client/portable.ts";
import { example } from "./member-cases.ts";
import { policy } from "../server/shared/entitlements.ts";

const id = process.env.CANDIDATE_ID || "test-" + randomUUID();
const root = process.env.CANDIDATE_ROOT || resolve(".preview", "tests", randomUUID());
const file = portableFile(root,id);
const folder = dirname(file);
const moved = join(root, "tests", randomUUID(), "new folder #1", "Workshop & Café.html");
const url = pathToFileURL(moved).href;

beforeAll(async () => {
  if (!process.env.CANDIDATE_ROOT) {
    execFileSync(process.execPath, ["scripts/portable.ts",id], {
      env:{ ...process.env, NODE_ENV:"production", TEST_BUILD_ROOT:root }, windowsHide:true
    });
  }
  await mkdir(dirname(moved),{recursive:true});
  await copyFile(file,moved);
});

test("portable review rejects unconfirmed inputs and cannot upgrade a replay to a proof",async()=>{
  for (const id of ["../other",".","a/b","a\\b","", "C:"]) expect(()=>portableFile(root,id)).toThrow();
  const source=example();
  const unconfirmed={...source,confirmed:false};
  expect(await calculate("analyze",unconfirmed)).toMatchObject({verdict:"Unknown",proof:null});
  expect(await calculate("repair",{scenario:unconfirmed,change:"preserve"})).toMatchObject({verdict:"Unknown",proof:null});
  expect(await calculate("combinations",unconfirmed)).toMatchObject({ok:false});
  expect(await calculate("analyze",{...source,proof:{},verdict:"Verified"})).toMatchObject({verdict:"Unknown",proof:null});
  expect(await calculate("repair",{scenario:source,change:"preserve"})).toMatchObject({
    scenario:{rules:{expiry:policy}},result:{verdict:"Possible",proof:null,evidence:expect.stringContaining("unavailable")}
  });
  expect(source.rules.expiry).toBe("associated");
});

test("one movable HTML file carries its notices, exact version and script policy", async () => {
  expect(await readdir(folder)).toEqual(["Asterisk.html"]);
  const html = await readFile(file,"utf8");
  const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];
  expect(script).toBeTruthy();
  expect(html).toContain("script-src 'sha256-" + createHash("sha256").update(script!).digest("base64") + "'");
  expect(html).toContain("connect-src 'none'");
  expect(html).not.toMatch(/<script[^>]+src=|<link[^>]+stylesheet|\.\/api\/|\/api\/whop|node:child_process|\.exe\b|sourceMappingURL=/i);
  expect(html).toContain(id);
  for (const pkg of ["pdfjs-dist","react-dom","zod"]) expect(html).toContain(pkg);
  expect(Buffer.byteLength(html)).toBeLessThan(6*1024*1024);
});

async function withoutServer(width:number, run:(page:Page, workers:string[])=>Promise<void>,fragment="") {
  const browser=await openBrowser();
  try {
    const page=await browser.newPage({
      serviceWorkers:"block",offline:true,viewport:{width,height:width===390?844:720},
      reducedMotion:width===390?"reduce":"no-preference"
    });
    const errors=trackErrors(page), requests:string[]=[], workers:string[]=[];
    page.setDefaultTimeout(4500);
    page.on("worker",worker=>workers.push(worker.url()));
    await page.context().route("**/*",route=>{
      const target=route.request().url();
      if(route.request().method()==="GET" && (target===url || target.startsWith("blob:"))) return route.continue();
      requests.push(new URL(target).protocol);
      return route.abort();
    });
    await run(page,workers);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
    expect(page.url()).toBe(url+fragment);
  } finally {await browser.close();}
}

const button=(page:Page,name:string)=>page.getByRole("button",{name,exact:true});
test.each([1280,390])("portable policy checks new text and repairs without any proof claim at %ipx", async width=>{
  await withoutServer(width,async page=>{
    const elapsed=await creatorJourney(page,url,{verified:false,fits:width===1280,beforeConfirm:async()=>{
      await see(button(page,"Browse Whop")).toHaveCount(0);
      await see(button(page,"Feedback")).toHaveCount(0);
    }});
    expect(elapsed).toBeLessThan(90000);
    await layout(page,"portable repair");
    await scan(page,"portable repair");
    const badge=button(page,"Offline copy");
    await see(badge).toHaveAttribute("data-version",id);
    await badge.focus();
    await page.keyboard.press("Enter");
    const modal=page.getByRole("dialog");
    await see(modal).toContainText("Lean");
    await see(modal).toContainText("catalog");
    await see(modal).toContainText("feedback");
    await layout(page,"portable scope");
    await scan(page,"portable scope");
    const [download]=await Promise.all([page.waitForEvent("download"),button(page,"Save third-party notices").click()]);
    expect(download.suggestedFilename()).toBe("Asterisk-notices.txt");
    const notices=await readFile(await download.path(),"utf8");
    for(const value of ["Apache License","pdfjs-dist","scheduler","react-dom","zod","MIT License"])
      expect(notices).toContain(value);
    await page.keyboard.press("Escape");
    await see(badge).toBeFocused();
    await button(page,"Undo repair").click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await button(page,"Edit rule").click();
    await page.getByLabel("Proposed rule").fill("When Gold expires, remove all Gold benefits.\n2.3\nExcludes weekends.");
    await button(page,"Review rule").click();
    await see(page.getByRole("alert")).toContainText("Excludes weekends");
    await see(button(page,"Confirm and replay")).toBeDisabled();
    await page.reload();
    await see(page.getByLabel("Proposed rule")).not.toHaveValue(/Gold/);
  });
});

test("the embedded PDF worker combines new policy text with a question and never sends it",async()=>{
  await withoutServer(1280,async(page,workers)=>{
    const click=(name:string)=>button(page,name).click();
    await page.goto(url);
    const rule=["Lifetime grants: Studio.","Gold grants: Studio, Coaching.",
      "When Gold expires, remove all Gold benefits.","Keep lifetime access."];
    await page.getByLabel("Proposed rule").fill("Will I keep access to Coaching when Gold expires?");
    await click("Use a document");
    await see(page.locator(".keep-question input")).toBeChecked();
    expect(workers).toEqual([]);
    await page.getByLabel("Policy file").setInputFiles({name:"Terms.pdf",mimeType:"application/pdf",
      buffer:policyPdf([rule.slice(0,2),rule.slice(2)])});
    await see(page.getByRole("textbox",{name:"Policy text",exact:true})).toHaveValue(rule.join("\n\n"));
    expect(workers).toHaveLength(1);
    expect(workers[0]).toMatch(/^blob:/);
    await click("Choose paragraphs");
    await click("Select all");
    await see(button(page,"Use selected text")).toBeDisabled();
    await page.getByRole("checkbox",{name:/compared.*PDF/i}).check();
    await click("Use selected text");
    await click("Review rule");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Coaching");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await page.getByLabel("Follow a benefit",{exact:true}).selectOption("Studio");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Possible");
    await see(page.locator('[data-grant="Lifetime → Studio"]')).toHaveAttribute("data-state","active");
    await see(page.locator('[data-grant="Gold → Coaching"]')).toHaveAttribute("data-state","ended");
    await click("Compare rules");
    await see(page.getByRole("dialog")).toContainText("unavailable");
    await click("Try more purchases");
    await click("Add purchase");
    await page.getByLabel("Purchase 1 grants").fill("Coaching");
    await click("Check combinations");
    await see(page.getByRole("dialog").locator("tbody tr")).toHaveCount(4);
    await see(page.getByRole("dialog")).toContainText("Coaching");
    await see(page.locator(".counts strong")).toHaveText(["3 of 4","0 of 4"]);
  });
});

test("the offline copy recalculates and reverses all six other examples",async()=>{
  await withoutServer(1280,async page=>{
    const click=(name:string)=>button(page,name).click();
    const choose=async(name:string)=>{
      await click("Examples");
      await page.getByRole("button",{name:new RegExp(name)}).click();
    };
    await page.goto(url);
    await choose("Graduation plan");
    const date=page.locator("[data-earliest]");
    await see(date).toHaveText("Spring 2028");
    await page.getByLabel("Foundations complete").check();
    await see(date).toHaveText("Spring 2027");
    await click("Undo");
    await see(date).toHaveText("Spring 2028");
    const verdict=page.locator("[data-verdict]");
    for (const [name,repair,fixed] of [
      ["Internship eligibility","Try December 2027","In the window"],
      ["Shared payment","Raise cap to $66.00","$66.00 each"],
      ["Student placements","Add 2 slots","Everyone placed"],
      ["Plan renewal","Keep the 20% discount","Rate honored"],
      ["Refund window","Count from delivery","Deadlines match"]
    ]) {
      await choose(name);
      await see(verdict).toHaveText("Conflict");
      await click(repair);
      await see(verdict).toHaveText("Possible");
      await see(page.locator("[data-result]")).toHaveText(fixed);
      await click("Undo");
      await see(verdict).toHaveText("Conflict");
    }
  });
});

test("a fresh offline practice link opens only its editable draft and keeps confirmation explicit",async()=>{
  await withoutServer(390,async page=>{
    await page.goto(url+"#practice-18");
    const field=page.getByRole("textbox",{name:"Your wording"});
    await see(field).toHaveValue(/2027-02-29/,{timeout:1400});
    await button(page,"Review values").click();
    await see(page.getByRole("alert")).toContainText("Use real dates");
    await see(button(page,"Use these values")).toHaveCount(0);
    await field.fill("Purchased 2028-02-29. Delivered 2028-03-03. Allow refunds within 14 days of delivery.");
    await button(page,"Review values").click();
    await button(page,"Use these values").click();
    await see(page.locator("[data-verdict]")).toHaveText("Possible");
    await see(page.locator("[data-result]")).toHaveText("Deadlines match");
    await button(page,"Undo").click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await see(page.locator("[data-practice]")).toHaveCount(0);
  },"#practice-18");
});
