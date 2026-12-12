import { expect, test } from "vitest";
import { expect as see } from "@playwright/test";
import { readFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { testPreview, openBrowser } from "./support.ts";
import { layout, scan } from "./accessibility.ts";
import { trackErrors } from "./journey.ts";
import { binaryName, proofSource } from "../server/proof.ts";

test.each([[1280,true],[390,false]] as const)("compare the same events and export a label-free decision with proof available %s %s",async(width,verified)=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    if(!verified){
      const bin=join(pair.root,"builds",pair.version,"proof",binaryName);
      await rename(bin,bin+".disabled");
    }
    const page=await browser.newPage({viewport:{width,height:width===1280?720:844}});
    const errors=trackErrors(page);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const dialog=page.getByRole("dialog");
    const outgoing:string[]=[];
    await page.route("**/*",async route=>{
      const r=route.request();
      if(new URL(r.url()).origin!==pair.url){errors.push("unexpected external request");return route.abort()}
      if(r.method()==="POST") outgoing.push(r.url().split("/").at(-1)!);
      await route.continue();
    });
    page.setDefaultTimeout(5000);
    await page.goto(pair.url);
    await page.getByLabel("Proposed rule").fill("When HiddenPlan expires, remove all HiddenPlan benefits.");
    await click("Review rule");
    await page.getByLabel("Lifetime grants",{exact:true}).fill("SharedSecret, ArchiveSecret");
    await page.getByLabel("HiddenPlan grants",{exact:true}).fill("SharedSecret, ChannelSecret");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/HiddenPlan expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText(verified?"Verified":"Possible");
    const count=outgoing.length;
    await click("Compare rules");
    await see(dialog).toContainText("Same purchases");
    const row=(label:string)=>dialog.getByRole("row").filter({hasText:label});
    await see(row("SharedSecret")).toContainText(/Lost.*Kept/);
    await see(row("ArchiveSecret")).toContainText(/Kept.*Kept/);
    await see(row("ChannelSecret")).toContainText(/Ends.*Ends/);
    await see(dialog).toContainText(verified?"Lean":"unavailable");
    await layout(page,"comparison");
    await scan(page,"comparison");
    const pending=page.waitForEvent("download");
    await click("Download summary");
    const file=await pending;
    expect(file.suggestedFilename()).toBe("asterisk-review.txt");
    const report=await readFile(await file.path(),"utf8");
    expect(report).not.toMatch(/HiddenPlan|Secret|When |localhost|127\.0\.0\.1|https?:\/\//);
    expect(report).toContain(pair.version);
    expect(report).toContain("Synthetic purchases");
    expect(report).toContain("Lost");
    expect(report).toContain("Kept");
    expect(report).toContain("Ends");
    expect(report).toContain("billing");
    if(verified)expect(report).toContain(proofSource);
    else {
      expect(report).toContain("unavailable");
      expect(report).not.toContain("Verified");
      expect(report).not.toContain(proofSource);
    }
    expect(outgoing.length).toBe(count);
    await page.keyboard.press("Escape");
    await see(page.getByRole("button",{name:"Compare rules"})).toBeFocused();
    await click("Undo repair");
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await see(page.locator('[data-grant="Lifetime → SharedSecret"]')).toHaveAttribute("data-state","lost");
    await click("Edit rule");
    await see(page.getByRole("button",{name:"Compare rules"})).toHaveCount(0);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},90_000);

test("assigns rows by actual purchase coverage, including long names and repeated grants",async()=>{
  const {analyzeMembership,repair}=await import("../server/membership.ts");
  const {example}=await import("./member-cases.ts");
  const {compareExpiry,summary}=await import("../client/comparison.ts");
  const source=example("Foundation","Extras","Shared","Private1");
  source.facts.products[0].benefits.push("Private2","1".repeat(64),"Café");
  source.facts.products[1].benefits.push("1".repeat(64),"Café","Private3");
  const first=await analyzeMembership(source,".");
  const updated=await repair({scenario:source,change:"preserve"},".");
  if (!("scenario" in updated))throw Error("Expected repair");
  const after=updated.result;
  const rows=compareExpiry(first,after);
  expect(rows.map(r=>[r.name,r.original,r.repaired])).toEqual([
    ["Shared","Lost","Kept"],["Private2","Kept","Kept"],["1".repeat(64),"Lost","Kept"],
    ["Café","Lost","Kept"],["Private1","Ends","Ends"],["Private3","Ends","Ends"]
  ]);
  const output=summary(first,after,"test");
  expect(output).not.toMatch(/Café|Private\d|Shared|Foundation|Extras|11111111/);
  for(const row of rows)expect(output).toContain("Benefit "+row.n+" | "+(row.shared?"Yes":"No")+" | "+row.original+" | "+row.repaired);
  const stale=structuredClone(after);
  stale.frames[1].grants.pop();
  expect(()=>compareExpiry(first,stale)).toThrow();
  expect(()=>summary(first,stale,"test")).toThrow();
});

test("the last replay step keeps its actions together and long labels stay inside the comparison",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    page.setDefaultTimeout(5000);
    await page.goto(pair.url);
    await click("Review rule");
    const names=Array.from({length:8},(_,i)=>String(i).repeat(64));
    const extras=Array.from({length:7},(_,i)=>String.fromCharCode(65+i).repeat(64));
    await page.getByLabel("Lifetime grants",{exact:true}).fill(names.join(", "));
    await page.getByLabel("Pro grants",{exact:true}).fill([names[0],...extras].join(", "));
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Pro expires/}).click();
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    for(const width of [320,360,390,740,741,1280]){
      await page.setViewportSize({width,height:810});
      const lines=await page.locator(".playback button").evaluateAll(items=>{
        const rows:number[]=[];
        for(const el of items){
          const r=el.getBoundingClientRect();
          if(!rows.some(y=>Math.abs(y-r.y)<12))rows.push(r.y);
        }
        return rows.length;
      });
      expect.soft(lines,width+"px").toBeLessThanOrEqual(width<=740?2:1);
      await layout(page,"controls "+width);
    }
    await page.setViewportSize({width:320,height:640});
    await click("Compare rules");
    await see(page.getByRole("dialog").getByRole("row")).toHaveCount(16);
    await layout(page,"fifteen tall rows");
    await scan(page,"fifteen tall rows");
    await see(page.getByRole("button",{name:"Download summary"})).toBeEnabled();
    await page.keyboard.press("Escape");
    await see(page.getByRole("button",{name:"Compare rules"})).toBeFocused();
  }finally{await browser.close();await pair.stop()}
},90_000);

test.each([false,true])("pending undo cannot leave the wrong comparison open on failure = %s",async fail=>{
  const pair=await testPreview(),browser=await openBrowser();
  const gate=Promise.withResolvers<void>();
  try{
    const page=await browser.newPage();
    const errors=trackErrors(page);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    page.setDefaultTimeout(4000);
    await page.goto(pair.url);
    await button("Review rule").click();
    await button("Confirm and replay").click();
    await page.getByRole("button",{name:/Pro expires/}).click();
    await button("Repair rule").click();
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await page.route("**/api/repair",async route=>{await gate.promise;
      if(fail)await route.fulfill({json:{verdict:"Unknown"}});
      else await route.continue();});
    await button("Undo repair").click();
    await see(button("Checking…")).toBeDisabled();
    await see(button("Compare rules")).toBeDisabled({timeout:600});
    await see(button("View proof")).toBeDisabled({timeout:600});
    await see(button("See evidence")).toBeDisabled({timeout:600});
    gate.resolve();
    if(fail) {
      await see(page.getByRole("alert")).toContainText("previous replay");
      await see(page.locator("[data-verdict]")).toHaveText("Verified");
      for(const name of ["Compare rules","View proof","See evidence"])await see(button(name)).toBeEnabled();
      await button("Compare rules").click();
      await see(page.getByRole("dialog")).toContainText("Kept");
      await page.keyboard.press("Escape");
      await page.unroute("**/api/repair");
      await button("Undo repair").click();
    }
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await see(button("Compare rules")).toHaveCount(0);
    await see(button("View proof")).toHaveCount(0);
    await see(button("See evidence")).toBeEnabled();
    expect(errors).toEqual([]);
  }finally{gate.resolve();await browser.close();await pair.stop()}
});
