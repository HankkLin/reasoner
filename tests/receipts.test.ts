import { test,expect } from "vitest";
import { expect as see } from "@playwright/test";
import { openBrowser,testPreview } from "./support.ts";
import { trackErrors } from "./journey.ts";
import type { Membership, MembershipResult } from "../server/membership.ts";

type Reply={scenario:Membership;result:MembershipResult};

test("the first replay must be for the purchase facts and rule just confirmed",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage();
    page.setDefaultTimeout(4000);
    const errors=trackErrors(page);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const stale=[
      (r:MembershipResult)=>{r.frames[0].grants[0].benefit="Different";},
      (r:MembershipResult)=>{r.frames.at(-1)!.lost=[];},
      (r:MembershipResult)=>{r.verdict="Verified";},
      (r:MembershipResult)=>{r.frames.pop();},
      (r:MembershipResult)=>{r.events.reverse();},
      (r:MembershipResult)=>{r.checked=0;},
    ];
    await page.route("**/api/analyze",async route=>{
      const response=await route.fetch();
      const json:MembershipResult=await response.json();
      stale.shift()?.(json);
      await route.fulfill({response,json});
    });
    await page.goto(pair.url);
    await click("Review rule");
    while(stale.length){
      await click("Confirm and replay");
      await see(page.getByRole("alert")).toContainText("didn’t match",{timeout:1600});
      await see(page.getByLabel("Lifetime grants",{exact:true})).toHaveValue("Course");
      await see(page.locator("[data-grant]")).toHaveCount(0);
    }
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Pro expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    expect(errors).toEqual([]);
  } finally {await browser.close();await pair.stop()}
});

test("an altered trace, grant, policy or proof receipt must keep the prior replay",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage();
    const errors=trackErrors(page);
    page.setDefaultTimeout(4000);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    await page.goto(pair.url);
    await click("Review rule");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Pro expires/}).click();
    const label=page.locator("[data-verdict]");
    await see(label).toHaveText("Conflict");
    const stale:((reply:Reply)=>void)[]=[
      ({result})=>{result.frames[1].grants.pop();},
      ({result})=>{result.frames.at(-1)!.active=[];},
      ({result})=>{result.frames.at(-1)!.grants.push({membership:"Pro",benefit:"Chat"});},
      ({scenario})=>{scenario.facts.products[0].benefits.push("Forum");},
      ({scenario})=>{scenario.rules.expiry="associated";},
      ({scenario})=>{scenario.proposal="Other proposal";},
      ({result})=>{result.proof!.source="1".repeat(64);},
      ({result})=>{result.proof!.policy="other";},
      ({result})=>{result.proof!.properties=["unrelated"];},
      ({result})=>{result.proof=null;},
      ({result})=>{result.verdict="Possible";},
      ({result})=>{result.evidence="Wrong scope";},
      ({result})=>{result.provenance={source:"sandbox"};},
      ({result})=>{result.explanation="Different facts";},
      ({result})=>{result.frames=[];},
    ];
    let count=0;
    await page.route("**/api/repair",async route=>{
      const response=await route.fetch();
      const json:Reply=await response.json();
      stale.shift()?.(json);
      count++;
      await route.fulfill({response,json});
    });
    const rounds=stale.length;
    for(let i=0;i<rounds;i++){
      const reply=page.waitForResponse("**/api/repair");
      await click("Repair rule");
      await reply;
      await see(page.getByRole("alert")).toContainText("previous replay",{timeout:1600});
      await see(page.getByRole("button",{name:"Repair rule",exact:true})).toBeEnabled();
      await see(label).toHaveText("Conflict");
      await see(page.getByRole("button",{name:"View proof"})).toHaveCount(0);
      await see(page.locator('[data-grant="Lifetime → Course"]')).toHaveAttribute("data-state","lost");
    }
    expect(count).toBe(rounds);
    await click("Repair rule");
    await see(label).toHaveText("Verified");
    await click("Undo repair");
    await see(label).toHaveText("Conflict");
    expect(errors).toEqual([]);
  } finally {await browser.close();await pair.stop()}
},90_000);
