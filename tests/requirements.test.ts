import { expect, test } from "vitest";
import { expect as see } from "@playwright/test";
import { analyzeDegree } from "../server/graduation.ts";
import { course,plan } from "./degree-cases.ts";
import { openBrowser,testPreview } from "./support.ts";
import { scan,layout } from "./accessibility.ts";
import { trackErrors } from "./journey.ts";

test("requirement names are distinct after Unicode and space normalization",()=>{
  const first=course("one",[0]);
  first.name="Café studio";
  for (const name of ["CAFE\u0301 studio","Café  studio","Café\u00a0studio","Café\tstudio","Café\u200bstudio",
    "Studio\u202e2028","\u2066Course\u2069", "Workshop\nII", "a".repeat(65)]) {
    const other={...course("two",[1]),name};
    expect(analyzeDegree(plan([first,other])).verdict,name).toBe("Unknown");
  }
  expect(analyzeDegree(plan([first,{...course("two",[1]),name:"Café studio II"}])).earliest).toBe(1);
});

test.each([360,1280])("editing names never silently clips, hides direction controls or loses prerequisites at %spx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height:width===360?740:720}});
    page.setDefaultTimeout(4400);
    const errors=trackErrors(page);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const field=page.getByLabel("Course name",{exact:true});
    const save=button("Save course"),alert=page.getByRole("alert");
    const verdict=page.locator("[data-verdict]");
    await page.goto(pair.url);
    await button("Examples").click();
    await page.getByRole("button",{name:/Graduation plan/}).click();
    await button("Edit Foundations").click();
    const over="A".repeat(64)+" II";
    await field.fill(over);
    await see(field).toHaveValue(over,{timeout:850});
    await see(save).toBeDisabled();
    await see(alert).toContainText("64");
    await field.fill("Financial\u202e II");
    await see(alert).toContainText("hidden");
    await see(save).toBeDisabled();
    await page.keyboard.press("Enter");
    await see(field).toBeVisible();
    await field.fill("  Cafe\u0301  studio  ");
    await save.click();
    await see(page.getByLabel("Café studio complete")).toBeVisible();
    await see(page.locator("[data-blocker]")).toContainText("Café studio");
    await see(page.locator("[data-blocker]")).toContainText("Capstone");
    await see(verdict).toHaveText("Conflict");
    await button("Edit Capstone").click();
    await field.fill("CAFÉ\u00a0Studio");
    await see(save).toBeDisabled();
    await see(alert).toContainText("distinct");
    await see(page.getByLabel("Requires Café studio")).toBeChecked();
    await scan(page,"duplicate requirement");
    await layout(page,"duplicate requirement");
    await page.keyboard.press("Escape");
    await see(button("Edit Capstone")).toBeFocused();
    const wide="界".repeat(64);
    await button("Edit Café studio").click();
    await field.fill(wide);
    await save.click();
    await see(page.locator("[data-blocker]")).toContainText(wide);
    await layout(page,"long multilingual course name");
    await button("Edit Capstone").click();
    await see(page.getByLabel("Requires "+wide)).toBeChecked();
    await layout(page,"long prerequisite");
    await page.keyboard.press("Escape");
    await button("Edit "+wide).click();
    const code="W".repeat(64);
    await field.fill(code);
    await save.click();
    await see(page.locator("[data-blocker]")).toContainText(code);
    for(const [w,h] of [[320,620],[390,844],[1024,768],[1280,720]]){
      await page.setViewportSize({width:w,height:h});
      await layout(page,"unbroken prerequisite code at "+w);
      expect.soft(await page.locator(".planner").evaluate(e=>e.scrollWidth<=e.clientWidth+1),"planner at "+w).toBe(true);
      await button("Edit Capstone").scrollIntoViewIfNeeded();
      await see(button("Edit Capstone")).toBeInViewport({ratio:1});
    }
    await button("Undo").click();
    await see(page.getByLabel(wide+" complete")).toBeVisible();
    await button("Undo").click();
    await see(page.getByLabel("Café studio complete")).toBeVisible();
    await button("Reset").click();
    await see(page.getByLabel("Foundations complete")).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});
