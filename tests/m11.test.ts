import { test, expect, beforeAll, afterAll } from "vitest";
import { expect as see, type Browser, type Page } from "@playwright/test";
import { join } from "node:path";
import { openBrowser, testPreview } from "./support.ts";
import { trackErrors } from "./journey.ts";
import { layout, scan, evidence } from "./accessibility.ts";

let browser:Browser;
let pair:Awaited<ReturnType<typeof testPreview>>;
const sizes = [[1440,900],[1366,768],[1280,720],[390,844]] as const;
beforeAll(async()=>{
  pair=await testPreview();
  browser=await openBrowser();
  console.log("Private visual audit",pair.data);
});
afterAll(async()=>{ await browser?.close(); await pair?.stop(); });

const button = (page:Page,name:string)=>page.getByRole("button",{name,exact:true});
async function start(page:Page) {
  await page.goto(pair.url);
  page.setDefaultTimeout(4000);
  await see(page.getByText("Connected",{exact:true})).toBeAttached();
}

test.each(sizes)("visible controls, readable evidence and no overflow at %d x %d",async(width,height)=>{
  const page = await browser.newPage({viewport:{width,height}});
  const errors = trackErrors(page);
  const check = async (name:string) => {
    await layout(page,name+" at "+width);
    await page.screenshot({fullPage:true,path:join(pair.data,width+"-"+name+".png")});
  };
  const click = (name:string) => button(page,name).click();
  try {
    await start(page);
    await check("entry");
    await evidence(page,"Why this matters",/Lifetime and Pro/);
    await click("Review rule");
    await see(button(page,"Confirm and replay")).toBeEnabled();
    await check("confirm");
    await click("Confirm and replay");
    await see(page.locator("[aria-current=step]")).toHaveText(/Buy Lifetime/);
    for (const [name,content] of [["first",/Buy Lifetime/],["overlap",/Buy Pro/],["cancel",/Stop Pro renewal/],["expiry",/Pro expires/]] as const) {
      if (name !== "first") await click("Next step");
      await check(name);
      await evidence(page,"See evidence",content);
    }
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await check("repaired");
    await evidence(page,"See evidence",/only grants belonging/);
    await evidence(page,"View proof",/revokeIdempotent/);
    await click("Examples");
    await check("gallery");
    await page.getByRole("button",{name:/Graduation plan/}).click();
    await see(page.locator("[data-earliest]")).toHaveText("Spring 2028");
    await check("degree");
    await evidence(page,"Why this date",/Prerequisites/);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
});

test("keyboard playback moves and retains focus on the selected event and after a repair",async()=>{
  const page = await browser.newPage();
  try {
    await start(page);
    await button(page,"Review rule").press("Enter");
    await see(button(page,"Confirm and replay")).toBeEnabled();
    await button(page,"Confirm and replay").press("Enter");
    const events=page.locator(".events button");
    await events.first().focus();
    const selected=page.locator(".events [aria-current=step]");
    for (const [key,index] of [["ArrowRight",1],["End",3],["ArrowLeft",2],["Home",0],["ArrowDown",1],["ArrowUp",0]] as const) {
      await page.keyboard.press(key);
      await see(events.nth(index)).toHaveAttribute("aria-current","step");
      await see(selected).toBeFocused();
    }
    await button(page,"Next step").focus();
    for (let i=0;i<3;i++) await page.keyboard.press("Enter");
    await see(button(page,"Repair rule")).toBeFocused();
    await page.keyboard.press("Enter");
    await see(button(page,"Undo repair")).toBeFocused();
    await evidence(page,"View proof",/preservesSharedBenefit/);
    await button(page,"Undo repair").press("Enter");
    await see(button(page,"Repair rule")).toBeFocused();
  } finally { await page.close(); }
});

test("automated accessibility checks cover the editor, dialogs, all local examples and decision states",async()=>{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const click=(name:string)=>button(page,name).click();
  const errors=trackErrors(page);
  try {
    await start(page);
    await scan(page,"entry");
    await click("Feedback");
    await scan(page,"feedback");
    await page.keyboard.press("Escape");
    await click("Review rule");
    await see(button(page,"Confirm and replay")).toBeEnabled();
    await scan(page,"confirmation");
    await click("Confirm and replay");
    await see(page.locator(".diagram")).toBeVisible();
    await scan(page,"initial replay");
    for(let i=0;i<3;i++) await click("Next step");
    await scan(page,"conflict");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await scan(page,"verified repair");
    await click("View proof");
    await scan(page,"proof dialog");
    await page.keyboard.press("Escape");
    await page.setViewportSize({width:390,height:844});
    await scan(page,"mobile replay");
    await click("Examples");
    await scan(page,"gallery");
    for (const title of ["Graduation plan","Internship eligibility","Shared payment","Student placements","Plan renewal","Refund window"]) {
      await page.getByRole("button",{name:new RegExp(title)}).click();
      await see(page.locator("[data-verdict]")).toHaveText("Conflict");
      await scan(page,title);
      await layout(page,title);
      await click("Examples");
    }
    expect(errors).toEqual([]);
  } finally { await page.close(); }
});
