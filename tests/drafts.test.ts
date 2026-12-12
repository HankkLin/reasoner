import { expect, test } from "vitest";
import { expect as see } from "@playwright/test";
import { openBrowser, testPreview } from "./support.ts";
import { trackErrors } from "./journey.ts";
import { layout, scan } from "./accessibility.ts";

test("switching examples keeps the purchase draft in this tab but never revives a verdict",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=trackErrors(page);
    page.setDefaultTimeout(4000);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const click=(name:string)=>button(name).click();
    const select=async(name:string)=>{
      await click("Examples");
      await page.getByRole("button",{name:new RegExp(name)}).click();
    };
    const rule=page.getByLabel("Proposed rule");
    const typed="When Slate expires, remove all Slate benefits. Keep lifetime access.";
    const life=page.getByRole("textbox",{name:"Lifetime grants",exact:true}),plan=page.getByRole("textbox",{name:"Slate grants",exact:true});
    await page.goto(pair.url);
    await rule.fill(typed);
    await click("Review rule");
    await life.fill("Sculpture, Studio");
    await plan.fill("Studio, Critiques");
    await page.getByLabel("Benefit to check").selectOption("Studio");
    await select("Graduation plan");
    await select("Membership access");
    await see(rule).toHaveValue(typed);
    await click("Review rule");
    await see(life).toHaveValue("Sculpture, Studio",{timeout:1200});
    await see(plan).toHaveValue("Studio, Critiques");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Studio");
    await see(page.locator(".confirm")).toContainText("previous benefits");
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Slate expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await select("Shared payment");
    await select("Membership access");
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await click("Review rule");
    await see(page.getByLabel("At expiry")).toHaveValue("associated");
    await see(plan).toHaveValue("Studio, Critiques");
    await click("Edit rule");
    await rule.fill(typed.replaceAll("Slate","Jade"));
    await click("Review rule");
    await see(life).toHaveValue("Course");
    await see(page.getByRole("textbox",{name:"Jade grants",exact:true})).toHaveValue("Course, Chat");
    await see(page.getByLabel("Benefit to check")).toHaveValue("");
    await click("Edit rule");
    await click("Reset");
    await select("Graduation plan");
    await select("Membership access");
    await click("Review rule");
    await see(page.getByRole("textbox",{name:"Pro grants",exact:true})).toHaveValue("Course, Chat");
    await see(page.locator(".confirm")).not.toContainText("previous benefits");
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("drafts carry unfinished form fields, course choices and undo history only in the active tab",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const context=await browser.newContext({viewport:{width:390,height:844}});
    const page=await context.newPage();
    page.setDefaultTimeout(4000);
    const errors=trackErrors(page);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const select=async(name:string)=>{
      await button("Examples").click();
      await page.getByRole("button",{name:new RegExp(name)}).click();
    };
    const bill=page.getByLabel("Bill total (USD)");
    const verdict=page.locator("[data-verdict]");
    await page.goto(pair.url);
    await select("Shared payment");
    await bill.fill("159.30");
    await button("Recalculate").click();
    await see(verdict).toHaveText("Possible");
    await bill.fill("83.24");
    await page.getByLabel("People",{exact:true}).clear();
    await select("Graduation plan");
    await button("Edit Foundations").click();
    await page.getByLabel("Course name").fill("Logic lab");
    await button("Save course").click();
    await page.getByLabel("Logic lab complete").check();
    await see(verdict).toHaveText("Possible");
    await button("Examples").click();
    await see(page.locator(".gallery")).toContainText("Draft",{timeout:1000});
    await layout(page,"examples with drafts");
    await scan(page,"examples with drafts");
    await page.getByRole("button",{name:/Shared payment/}).click();
    await see(bill).toHaveValue("83.24",{timeout:1500});
    await see(page.getByLabel("People",{exact:true})).toHaveValue("");
    await see(verdict).toHaveCount(0);
    await see(button("Use a sentence")).toBeDisabled();
    await button("Undo").click();
    await see(bill).toHaveValue("159.30");
    await see(verdict).toHaveText("Possible");
    await button("Undo").click();
    await see(bill).toHaveValue("198.00");
    await see(verdict).toHaveText("Conflict");
    await select("Graduation plan");
    await see(page.getByLabel("Logic lab complete")).toBeChecked();
    await see(page.locator("[data-earliest]")).toHaveText("Spring 2027");
    await button("Undo").click();
    await see(page.getByLabel("Logic lab complete")).not.toBeChecked();
    await see(page.locator("[data-earliest]")).toHaveText("Spring 2028");
    const second=await context.newPage();
    await second.goto(page.url());
    await second.getByRole("button",{name:"Examples",exact:true}).click();
    await see(second.locator(".gallery")).not.toContainText("Draft");
    await second.getByRole("button",{name:/Graduation plan/}).click();
    await see(second.getByLabel("Foundations complete")).toBeVisible();
    await second.close();
    await button("Reset").click();
    await select("Plan renewal");
    await page.getByLabel("Renewal rule").selectOption("keep");
    await page.getByLabel("Original discount (%)").fill("31");
    await select("Graduation plan");
    await see(page.getByLabel("Foundations complete")).not.toBeChecked();
    await see(button("Undo")).toBeDisabled();
    await select("Plan renewal");
    await see(page.getByLabel("Renewal rule")).toHaveValue("keep");
    await see(page.getByLabel("Original discount (%)")).toHaveValue("31");
    await see(verdict).toHaveCount(0);
    await button("Recalculate").click();
    await see(verdict).toHaveText("Possible");
    await page.reload();
    await select("Plan renewal");
    await see(page.getByLabel("Renewal rule")).toHaveValue("drop");
    await see(page.getByLabel("Original discount (%)")).toHaveValue("20");
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("removing written purchase lists discards source-specific overrides",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage();
    page.setDefaultTimeout(3800);
    await page.goto(pair.url);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const expiry="When Gold expires, remove all Gold benefits.";
    const rule=page.getByLabel("Proposed rule");
    await rule.fill("Lifetime grants: Studio. Gold grants: Studio, Chat. "+expiry);
    await click("Review rule");
    await page.getByRole("textbox",{name:"Lifetime grants",exact:true}).fill("Workshop");
    await page.getByLabel("Benefit to check").selectOption("Workshop");
    await click("Edit rule");
    await rule.fill(expiry);
    await click("Review rule");
    await see(page.getByRole("textbox",{name:"Lifetime grants",exact:true})).toHaveValue("Course",{timeout:1200});
    await see(page.getByRole("textbox",{name:"Gold grants",exact:true})).toHaveValue("Course, Chat");
    await see(page.getByLabel("Benefit to check")).toHaveValue("");
    await see(page.locator(".confirm")).toContainText("sample benefits");
  }finally{await browser.close();await pair.stop()}
});

test("the fiftieth entry evicts the oldest edit and undo stops at the oldest retained plan",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage();
    page.setDefaultTimeout(4000);
    await page.goto(pair.url);
    await page.getByRole("button",{name:"Examples",exact:true}).click();
    await page.getByRole("button",{name:/Graduation plan/}).click();
    const limit=page.getByRole("combobox",{name:"Courses per term",exact:true});
    const undo=page.getByRole("button",{name:"Undo",exact:true});
    for(let i=0;i<50;i++) await limit.selectOption(i%2 ? "6" : "5");
    for(let i=0;i<49;i++) await undo.press("Enter");
    await see(undo).toBeDisabled();
    await see(limit).toHaveValue("5",{timeout:800});
    await page.getByRole("button",{name:"Reset",exact:true}).click();
    await see(limit).toHaveValue("2");
  }finally{await browser.close();await pair.stop()}
});
