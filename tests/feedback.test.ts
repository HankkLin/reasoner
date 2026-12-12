import {expect,test} from "vitest";
import {expect as see} from "@playwright/test";
import {layout,scan} from "./accessibility.ts";
import {testPreview,openBrowser} from "./support.ts";
import {trackErrors} from "./journey.ts";

test("a delayed success for a closed feedback form cannot replace a newer draft",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  const gate=Promise.withResolvers<void>();
  try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(4000);
    const errors=trackErrors(page);
    const btn=(name:string)=>page.getByRole("button",{name,exact:true});
    const steps=page.getByLabel("Steps"),expected=page.getByLabel("Expected behavior");
    const notes:Record<string,string>[]=[];
    await page.route("**/api/feedback",async route=>{
      notes.push(route.request().postDataJSON());
      if(notes.length===1)await gate.promise;
      await route.fulfill({status:201,json:{saved:true}});
    });
    await page.goto(pair.url);
    await btn("Feedback").click();
    await steps.fill("Original draft");
    await expected.fill("First example.");
    const pending=page.waitForResponse("**/api/feedback");
    await btn("Save locally").click();
    await see(btn("Saving…")).toBeDisabled({timeout:700});
    await see(steps).toBeDisabled();
    await page.keyboard.press("Escape");
    await btn("Examples").click();
    await btn("Feedback").click();
    await steps.fill("New draft");
    await expected.fill("Second example.");
    gate.resolve();
    await (await pending).finished();
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    await see(steps).toHaveValue("New draft");
    await see(expected).toHaveValue("Second example.");
    await btn("Save locally").click();
    await see(page.getByRole("dialog")).toContainText("Saved on this device");
    expect(notes.map(n=>[n.scenario,n.steps])).toEqual([["membership","Original draft"],["gallery","New draft"]]);
    expect(errors).toEqual([]);
  }finally{gate.resolve();await browser.close();await pair.stop()}
});

test("long feedback and whitespace are corrected in place and failures retain both fields",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:360,height:740}});
    const btn=(name:string)=>page.getByRole("button",{name,exact:true});
    page.setDefaultTimeout(4000);
    let count=0;
    await page.route("**/api/feedback",route=>route.fulfill({json:{saved:++count>1}}));
    await page.goto(pair.url);
    await btn("Feedback").click();
    await see(page.getByRole("dialog").locator("code")).toBeVisible({timeout:600});
    const steps=page.getByLabel("Steps"),expected=page.getByLabel("Expected behavior");
    const long="x".repeat(1500)+"Important detail";
    await steps.fill(long);
    await expected.fill("   ");
    await see(steps).toHaveValue(long,{timeout:750});
    await see(btn("Save locally")).toBeDisabled();
    await see(page.getByRole("alert")).toContainText("1,500");
    await steps.fill("Try undo while offline");
    await see(btn("Save locally")).toBeDisabled();
    await expected.fill("Keep the replay");
    await btn("Save locally").click();
    await see(page.getByRole("alert")).toContainText("save");
    await see(steps).toHaveValue("Try undo while offline");
    await see(expected).toHaveValue("Keep the replay");
    await scan(page,"feedback failure");
    await layout(page,"feedback failure");
    await btn("Save locally").click();
    await see(page.getByRole("dialog")).toContainText("Saved on this device");
    expect(count).toBe(2);
    expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length])).toEqual([0,0]);
  } finally {await browser.close();await pair.stop()}
});
