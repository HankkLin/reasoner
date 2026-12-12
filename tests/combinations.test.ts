import { test, expect } from "vitest";
import { expect as see } from "@playwright/test";
import { example } from "./member-cases.ts";
import { analyzeCombinations } from "../server/combinations.ts";
import { openBrowser, testPreview } from "./support.ts";
import { layout, scan } from "./accessibility.ts";
import { trackErrors } from "./journey.ts";

test("enumerate independent bundles against a set oracle from one plan through eight purchases",()=>{
  const labels=["Workshop","Notes","Office hours","Café","Video","Chat","書籍","Studio"];
  let seed=739127, checked=0, hits=0;
  const random=(n:number)=>((seed=(1664525*seed+1013904223)>>>0)>>>8)%n;
  for(let count=1;count<=8;count++){
    for(let i=0;i<12;i++){
      const source=example();
      const plans=Array.from({length:count-1},(_,j)=>({
        id:"Bundle "+(j+1), kind:j%2?"subscription" as const:"one-time" as const,
        benefits:labels.filter((_,k)=>k===j%8||random(4)===1)
      }));
      const subscription={id:"Pro",kind:"subscription" as const,benefits:labels.filter((_,k)=>k===0||random(3)===1)};
      source.facts.products=[...plans];
      source.facts.products.splice(random(count),0,subscription);
      const answer=analyzeCombinations(source);
      if(!answer.ok)throw Error("Valid plan rejected");
      expect(answer.rows.length).toBe(2**plans.length);
      const keys=new Set<string>();
      let conflicts=0;
      for(const row of answer.rows){
        expect(row.others.every(id=>plans.some(p=>p.id===id))).toBe(true);
        expect(new Set(row.others).size).toBe(row.others.length);
        const owned=new Set(plans.filter(p=>row.others.includes(p.id)).flatMap(p=>p.benefits));
        const lost=subscription.benefits.filter(label=>owned.has(label)).sort();
        const ended=subscription.benefits.filter(label=>!owned.has(label)).sort();
        expect([...row.lost].sort()).toEqual(lost);
        expect([...row.ends].sort()).toEqual(ended);
        expect(row.stillLost).toEqual([]);
        keys.add([...row.others].sort().join("|"));
        if(lost.length)conflicts++;
        checked++;
      }
      expect(keys.size).toBe(2**plans.length);
      expect(answer.conflicts).toBe(conflicts);
      expect(answer.repairedConflicts).toBe(0);
      hits+=conflicts;
    }
  }
  expect(checked).toBe(3060);
  expect(hits).toBeGreaterThan(0);
  expect(hits).toBeLessThan(checked);
  console.log("Compared combinations",JSON.stringify({checked,hits}));
});

test("empty, contradictory, unconfirmed and over-limit facts cannot produce counts",()=>{
  const source=example();
  for(const bad of [null,{}, {...source,confirmed:false},{...source, facts:{products:[]}},
    {...source,proposal:"When Pro expires, remove all Pro benefits unless told otherwise."},
    {...source,facts:{products:[...source.facts.products,...Array.from({length:7},(_,i)=>({id:"Extra "+i,kind:"one-time",benefits:["X"]}))]}}]){
    const answer=analyzeCombinations(bad);
    expect(answer.ok).toBe(false);
    expect(answer).not.toHaveProperty("rows");
  }
});

test.each([390,1280])("try extra purchase combinations, correct the inputs and return to the unchanged replay at %spx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    page.setDefaultTimeout(5000);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const errors=trackErrors(page),requests:string[]=[];
    await page.route("**/*",async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin!==pair.url || url.pathname.includes("whop")){errors.push("unexpected network access");return route.abort()}
      if(url.pathname.endsWith("/api/combinations"))requests.push(request.method());
      await route.continue();
    });
    await page.goto(pair.url);
    await click("Review rule");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Pro expires/}).click();
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await click("Compare rules");
    await click("Try more purchases");
    const modal=page.getByRole("dialog");
    await see(modal).toContainText("Lifetime");
    await click("Add purchase");
    const run=page.getByRole("button",{name:"Check combinations"});
    await see(run).toBeDisabled();
    const first=page.getByLabel("Purchase 1 grants");
    await first.fill("Chat, Studio");
    await click("Add purchase");
    await page.getByLabel("Purchase 2 grants").fill("Notes");
    await run.click();
    await see(modal).toContainText("6 of 8");
    await see(modal).toContainText("0 of 8");
    await see(modal).toContainText("replay");
    await see(modal).not.toContainText("Verified");
    await see(modal.locator(".counts")).toBeInViewport({ratio:1,timeout:900});
    await see(modal.locator("tbody tr").nth(3)).toBeInViewport({ratio:1,timeout:900});
    await layout(page,"combination results");
    await scan(page,"combination results");
    await first.fill("Archive");
    await see(modal).not.toContainText("6 of 8");
    await run.click();
    await see(modal).toContainText("4 of 8");
    await click("Remove purchase 2");
    await run.click();
    await see(modal).toContainText("2 of 4");
    await first.fill("course");
    await see(run).toBeDisabled();
    await see(modal.getByRole("alert")).toContainText("capitalization");
    await click("Back to comparison");
    await see(modal).toContainText("Same purchases");
    await page.keyboard.press("Escape");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await see(page.locator("[data-grant]")).toHaveCount(3);
    expect(requests).toEqual(["POST","POST","POST"]);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},90_000);

test("a plan with no current overlap can reveal a conflict from a hypothetical purchase",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const dialog=page.getByRole("dialog");
    page.setDefaultTimeout(4000);
    await page.goto(pair.url);
    await click("Review rule");
    await page.getByLabel("Lifetime grants",{exact:true}).fill("Design");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Pro expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Possible");
    await click("Try more purchases");
    await click("Check combinations");
    await see(dialog).toContainText("0 of 2");
    await see(dialog.getByRole("checkbox")).toHaveCount(0);
    await click("Add purchase");
    const added=page.getByLabel("Purchase 1 grants");
    await see(added).toBeFocused();
    await added.fill("Chat");
    await click("Check combinations");
    await see(dialog).toContainText("2 of 4");
    await see(dialog).toContainText("0 of 4");
    await see(dialog).not.toContainText("Verified");
    await click("Back to replay");
    await see(dialog).toHaveCount(0);
    await see(page.getByRole("button",{name:"Try more purchases"})).toBeFocused();
    await see(page.locator("[data-verdict]")).toHaveText("Possible");
    await click("Edit rule");
    await click("Review rule");
    await page.getByLabel("At expiry").selectOption("membership-only-v1");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Pro expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await click("Try more purchases");
    await see(dialog).toContainText("Your rule removes only");
    await click("Check combinations");
    await see(dialog).toContainText("0 of 2");
    await see(dialog).not.toContainText("original rule");
    await page.keyboard.press("Escape");
  } finally {await browser.close();await pair.stop()}
},90_000);

test("all 128 purchase sets can be filtered, paged through and corrected after a bad response",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:360,height:740}});
    const errors=trackErrors(page);
    page.setDefaultTimeout(5000);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const click=(name:string)=>button(name).click();
    const modal=page.getByRole("dialog");
    let count=0;
    await page.route("**/api/combinations",async route=>{
      const response=await route.fetch();
      const json=await response.json();
      count++;
      if(count===1) json.rows.pop();
      if(count===2) json.rows[1].lost=["Different"];
      if(count===3) json.conflicts=0;
      if(count===4) json.rows[4]=json.rows[2];
      await route.fulfill({response,json});
    });
    await page.goto(pair.url);
    await click("Review rule");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Pro expires/}).click();
    await click("Repair rule");
    await click("Compare rules");
    await click("Try more purchases");
    for(let i=1;i<=6;i++){
      await click("Add purchase");
      const input=page.getByLabel("Purchase "+i+" grants");
      await input.fill("Grant "+i);
    }
    await see(button("Add purchase")).toBeDisabled();
    await see(modal).toContainText("128 possible sets");
    for(let i=0;i<4;i++){
      const sent=page.waitForResponse("**/api/combinations");
      await click("Check combinations");
      await sent;
      await see(modal.getByRole("alert")).toContainText("Check the cases again");
      await see(modal.locator(".counts")).toHaveCount(0);
    }
    await click("Check combinations");
    await see(modal).toContainText("64 of 128");
    await see(modal).toContainText("0 of 128");
    await see(button("Previous combinations")).toBeDisabled();
    await click("Next combinations");
    await see(modal).toContainText("6–10 of 128");
    await click("Previous combinations");
    await modal.getByRole("checkbox").check();
    await see(modal).toContainText("1–5 of 64");
    const rows=modal.locator("tbody th");
    const seen:string[]=[];
    for(let i=0;i<13;i++){
      if(i>0)await click("Next combinations");
      seen.push(...await rows.allTextContents());
    }
    expect(new Set(seen).size).toBe(64);
    expect(seen.every(r=>r.includes("Lifetime"))).toBe(true);
    await see(button("Next combinations")).toBeDisabled();
    await layout(page,"last purchase set");
    await scan(page,"last purchase set");
    await click("Remove purchase 4");
    await see(modal.locator(".counts")).toHaveCount(0);
    await see(button("Add purchase")).toBeEnabled();
    await see(modal).toContainText("64 possible sets");
    await page.keyboard.press("Escape");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    expect(errors).toEqual([]);
    expect(count).toBe(5);
  } finally {await browser.close();await pair.stop()}
},90_000);
