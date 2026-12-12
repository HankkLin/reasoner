import { expect,test } from "vitest";
import { expect as see, type Page } from "@playwright/test";
import { openBrowser,testPreview } from "./support.ts";
import { layout,scan } from "./accessibility.ts";
import { trackErrors } from "./journey.ts";

const sample="Lifetime grants: Workshop, Forum. Gold grants: Workshop, Office hours. When Gold expires, remove all Gold benefits.";
const question="Will I keep access to Office hours when Gold expires?";
const button=(page:Page,name:string)=>page.getByRole("button",{name,exact:true});
const follow=(page:Page)=>page.getByRole("combobox",{name:"Follow a benefit",exact:true});

test.each([[1280,720],[390,844],[320,568]])("follow another benefit at expiry without rewriting the question or rerunning analysis at %ipx",async(width,height)=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height},reducedMotion:width===320?"reduce":"no-preference"});
    page.setDefaultTimeout(4400);
    const errors=trackErrors(page),actions:string[]=[];
    page.on("request",r=>{if(r.method()==="POST")actions.push(r.url().split("/").at(-1)!)});
    const choice=follow(page),answer=page.locator("[data-focus-answer]");
    const restore=button(page,"Reset view");
    const click=(name:string)=>button(page,name).click();
    const draft=page.getByLabel("Proposed rule",{exact:true});
    const verdict=page.locator("[data-verdict]");
    await page.goto(pair.url);
    await draft.fill(question+"\n"+sample);
    await click("Review rule");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Office hours");
    await click("Confirm and replay");
    await see(choice).toHaveCount(0);
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(choice).toHaveValue("Office hours",{timeout:1000});
    await see(answer).toHaveAttribute("data-focus-answer","ended");
    await see(answer).toContainText("Access to Office hours ends with Gold.");
    await see(verdict).toHaveText("Conflict");
    await see(restore).toHaveCount(0);
    await see(choice.locator("option")).toHaveText(["All benefits","Workshop","Forum","Office hours"]);
    const summary=await page.locator("[data-summary]").innerText();
    await choice.press("ArrowUp");
    await see(answer).toContainText("Forum stays");
    await see(answer).toHaveAttribute("data-focus-answer","kept");
    await see(restore).toBeEnabled();
    await choice.press("ArrowUp");
    await see(answer).toContainText("Workshop is lost");
    await see(answer).toHaveAttribute("data-focus-answer","lost");
    await see(verdict).toHaveText("Conflict");
    await see(page.locator("[data-summary]")).toHaveText(summary);
    await layout(page,"separate overall and selected outcomes");
    if(width===390)await scan(page,"follow a different benefit");
    await click("See evidence");
    const modal=page.getByRole("dialog");
    await see(modal).toContainText("Workshop is lost");
    await see(modal).toContainText("Original focus");
    await see(modal).toContainText("Office hours");
    await page.keyboard.press("Escape");
    await click("Previous step");
    await see(answer).toHaveCount(0);
    await see(choice).toHaveCount(0);
    await click("Next step");
    await see(choice).toHaveValue("Workshop");
    expect(actions).toEqual(["parse","analyze"]);
    await click("Repair rule");
    await see(verdict).toHaveText("Verified");
    await see(answer).toHaveAttribute("data-focus-answer","kept");
    await see(answer).toContainText("Workshop stays");
    await restore.press("Enter");
    await see(choice).toBeFocused();
    await see(choice).toHaveValue("Office hours");
    await see(answer).toHaveAttribute("data-focus-answer","ended");
    await see(verdict).toHaveText("Verified");
    await choice.selectOption("");
    await see(answer).toHaveCount(0);
    await see(verdict).toHaveText("Verified");
    await click("View proof");
    await see(modal).toContainText("preservesSharedBenefit");
    await page.keyboard.press("Escape");
    await choice.selectOption("Workshop");
    await click("Undo repair");
    await see(answer).toHaveAttribute("data-focus-answer","lost");
    expect(actions).toEqual(["parse","analyze","repair","repair"]);
    await click("Edit rule");
    await see(draft).toHaveValue(question+"\n"+sample);
    await click("Review rule");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Office hours");
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("the sample starts with the overall result and can return to it without an extra request",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(4100);
    const click=(label:string)=>button(page,label).click();
    const choice=follow(page);
    await page.goto(pair.url);
    await click("Review rule");await click("Confirm and replay");
    await page.getByRole("button",{name:/Pro expires/}).click();
    await see(choice).toHaveValue("",{timeout:1100});
    await see(page.locator("[data-focus-answer]")).toHaveCount(0);
    await choice.selectOption("Chat");
    await see(page.locator("[data-focus-answer]")).toContainText("Chat ends with Pro");
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    for(const [width,height] of [[1280,720],[1366,768],[1440,900]]) {
      await page.setViewportSize({width,height});
      await see(button(page,"View proof")).toBeInViewport({ratio:1,timeout:1100});
    }
    await click("Reset view");
    await see(choice).toHaveValue("");
    await see(page.locator("[data-focus-answer]")).toHaveCount(0);
    await scan(page,"all benefits");
  }finally{await browser.close();await pair.stop()}
});

test("all sixteen distinct names remain selectable in a narrow replay with no overlap",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:320,height:568}});
    page.setDefaultTimeout(5200);
    const errors=trackErrors(page);
    const names=Array.from({length:16},(_,i)=>String.fromCharCode(65+i).repeat(64));
    const choice=follow(page),answer=page.locator("[data-focus-answer]");
    const sends:string[]=[];
    page.on("request",r=>{if(r.method()==="POST")sends.push(r.url().split("/").at(-1)!)});
    await page.goto(pair.url);await button(page,"Review rule").click();
    await page.getByLabel("Lifetime grants",{exact:true}).fill(names.slice(0,8).join(", "));
    await page.getByLabel("Pro grants",{exact:true}).fill(names.slice(8).join(", "));
    await button(page,"Confirm and replay").click();
    await page.getByRole("button",{name:/Pro expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Possible");
    await see(choice.locator("option")).toHaveCount(17,{timeout:1000});
    for(const [i,name] of names.entries()){
      await choice.selectOption(name);
      await see(answer).toContainText(name);
      await see(answer).toHaveAttribute("data-focus-answer",i<8?"kept":"ended");
      await see(page.locator("[data-verdict]")).toHaveText("Possible");
    }
    await layout(page,"16 benefit choices");
    await button(page,"Reset view").click();
    await see(choice).toHaveValue("");
    expect(sends).toEqual(["parse","analyze"]);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});
