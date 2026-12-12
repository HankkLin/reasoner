import { expect, test } from "vitest";
import { expect as see, type Page } from "@playwright/test";
import { openBrowser, testPreview } from "./support.ts";
import { trackErrors } from "./journey.ts";

// Walk the actual tab sequence both ways. A button can pass a visibility
// check and still be completely covered by the sticky dialog title.
async function walk(page:Page,stage:string) {
  const dialog=page.getByRole("dialog");
  const close=dialog.getByRole("button",{name:"Close"});
  const count=await dialog.locator("button:enabled,select:enabled,input:enabled:not([hidden]):not([type=radio]),input:checked[type=radio],textarea:enabled").count();
  expect(count).toBeGreaterThan(1);
  await close.focus();
  for(const key of ["Tab","Shift+Tab"]){
    for(let i=1;i<count;i++) {
      await page.keyboard.press(key);
      const item=await dialog.evaluate(async root=>{
        await new Promise<void>(done=>requestAnimationFrame(()=>done()));
        const node=document.activeElement as HTMLElement;
        const header=root.querySelector("header")!;
        const box=node.getBoundingClientRect();
        const cover=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
        return {name:(node.closest("label")?.innerText || node.innerText || node.tagName).slice(0,28),
          inside:root.contains(node),visible:!!cover && node.contains(cover),
          overlap:node.closest("header")?0:Math.max(0,header.getBoundingClientRect().bottom-box.top)};
      });
      const step=stage+" "+key+" "+i+" "+item.name;
      expect(item.inside,step).toBe(true);
      expect.soft(item.visible,step).toBe(true);
      expect.soft(item.overlap,step).toBeLessThan(1);
    }
  }
  await see(close).toBeFocused();
}

test.each([[320,568],[844,390]])("keyboard focus stays clear of toolbars in compact dialogs at %i × %i",async(width,height)=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width,height}});
    page.setDefaultTimeout(4200);
    const errors=trackErrors(page);
    await page.route("**/api/whop/**",route=>route.fulfill({json:{
      ok:true,source:"public",asOf:"2026-01-23T00:00:00.000Z",next:"sample",
      items:Array.from({length:5},(_,i)=>({title:"Studio training course "+i,billing:"Synthetic",experiences:["Workshop","Course"]}))
    }}));
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const close=async()=>{await page.keyboard.press("Escape");await see(page.getByRole("dialog")).toHaveCount(0)};
    await page.goto(pair.url);
    await click("Use a document");
    await click("Try sample");
    await walk(page,"file");
    const paragraphs=Array.from({length:8},(_,i)=>"When Gold expires, remove all benefits. Keep lifetime access. "+i);
    await page.getByRole("textbox",{name:"Policy text",exact:true}).fill(paragraphs.join("\n\n"));
    await click("Choose paragraphs");
    await click("Find");
    await page.locator(".paragraphs input").first().check();
    await walk(page,"paragraphs");
    await close();
    await click("Review rule");
    await click("Browse Whop");
    await see(page.locator("[data-product]")).toHaveCount(5);
    await walk(page,"catalog");
    await close();
    await click("Examples");
    await page.getByRole("button",{name:/Graduation plan/}).click();
    await click("Compare schedules");
    await see(page.locator(".plan-options input:checked")).toHaveCount(1);
    await walk(page,"schedules");
    await close();
    await click("Use a sentence");
    await walk(page,"sentence");
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},45_000);
