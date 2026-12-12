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
        const list=node.closest(".paragraphs")?.getBoundingClientRect();
        const cover=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
        return {name:(node.closest("label")?.innerText || node.innerText || node.tagName).slice(0,28),
          inside:root.contains(node),visible:!!cover && node.contains(cover),
          clipped:list?Math.max(0,list.top-box.top,box.bottom-list.bottom):0,
          below:Math.max(0,box.bottom-root.getBoundingClientRect().bottom),
          overlap:node.closest("header")?0:Math.max(0,header.getBoundingClientRect().bottom-box.top)};
      });
      const step=stage+" "+key+" "+i+" "+item.name;
      expect(item.inside,step).toBe(true);
      expect.soft(item.visible,step).toBe(true);
      expect.soft(item.overlap,step).toBeLessThan(1);
      expect.soft(item.below,step).toBeLessThan(1);
      expect.soft(item.clipped,step).toBeLessThan(1);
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

test("Tab and Enter bypass navigation with the skip link",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(4000);
    const errors=trackErrors(page);
    await page.goto(pair.url);
    const skip=page.getByRole("link",{name:"Skip to example"});
    await page.keyboard.press("Tab");
    await see(skip).toBeFocused({timeout:900});
    await page.keyboard.press("Enter");
    await see(page.getByRole("main")).toBeFocused();
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("Escape and Close after a pointer click return keyboard focus to the opener",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(4000);
    const errors=trackErrors(page);
    await page.goto(pair.url);
    const open=async(name:string,escape=true)=>{
      const button=page.getByRole("button",{name,exact:true});
      await see(button).toHaveAttribute("aria-haspopup","dialog");
      await button.click();
      const dialog=page.getByRole("dialog");
      await see(dialog).toBeVisible();
      if(escape) await page.keyboard.press("Escape");
      else await dialog.getByRole("button",{name:"Close",exact:true}).click();
      await see(dialog).toHaveCount(0);
      await see(button).toBeFocused({timeout:900});
    };
    for(const name of ["Feedback","Why this matters","What can I enter?","Use a document"]){
      await page.getByLabel("Proposed rule").focus();
      await open(name);
      await open(name,false);
    }
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const choose=async (name:RegExp)=>{
      await click("Examples");
      await page.getByRole("button",{name}).click();
    };
    await choose(/Graduation plan/);
    await open("Add course");
    await open("Edit Capstone",false);
    await open("Use a sentence");
    await choose(/Shared payment/);
    await open("See evidence");
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});
