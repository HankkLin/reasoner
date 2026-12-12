import { composeRule, type RuleFields } from "../client/template.ts";
import { parseRule } from "../server/language.ts";
import { expect, test } from "vitest";
import { expect as see } from "@playwright/test";
import { openBrowser, testPreview } from "./support.ts";
import { layout, scan } from "./accessibility.ts";
import { trackErrors } from "./journey.ts";

test.each([320,390,1280])("build an editable proposal locally and restore a previous draft at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width,height:width===320?640:width===390?844:720}});
    page.setDefaultTimeout(4500);
    const writes:string[]=[];
    page.on("request",r=>{if(r.method()!=="GET")writes.push(r.postData()??"")});
    const errors=trackErrors(page);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const click=(name:string)=>button(name).click();
    const editor=page.getByRole("textbox",{name:"Proposed rule"});
    const guide=page.getByRole("dialog");
    const open=()=>button("What can I enter?").press("Enter");
    const preview=guide.locator("[data-template]");
    const name=guide.getByRole("textbox",{name:"Plan name"});
    const life=guide.getByRole("textbox",{name:"Lifetime benefits"});
    const other=guide.getByRole("textbox",{name:"Plan benefits"});
    const focus=guide.getByRole("combobox",{name:"Question about"});
    const action=guide.getByRole("combobox",{name:"At expiry"});
    await page.goto(pair.url);
    await open();
    await see(name).toHaveValue("Gold",{timeout:1500});
    await see(preview).toContainText("Gold grants: Workshop, Office hours.");
    await see(preview).not.toContainText("?");
    await see(button("Use this rule")).toBeEnabled();
    await name.fill("Gold Club");
    await see(preview).toContainText('When "Gold Club" expires');
    await life.fill("Lab subject to renewal");
    await see(guide.getByRole("alert")).toContainText("condition");
    await see(life).toHaveAttribute("aria-invalid","true");
    await see(other).toHaveAttribute("aria-invalid","false",{timeout:600});
    await see(preview).toHaveCount(0);
    await see(button("Use this rule")).toBeDisabled();
    await life.fill("Lab, Prints");
    await other.fill("lab, Meetup");
    await see(guide.getByRole("alert")).toContainText("capitalization");
    await other.fill("Lab, Meetup");
    await focus.selectOption("Lab");
    await see(preview).toContainText('Will Lab stay when "Gold Club" expires?');
    await action.selectOption("membership-only-v1");
    await see(preview).toContainText('remove only "Gold Club" grants.');
    await life.fill("Prints");
    await other.fill("Meetup");
    await see(guide.getByRole("alert")).toContainText("Lab");
    await see(focus).toHaveValue("Lab");
    await see(button("Use this rule")).toBeDisabled();
    await focus.selectOption("Meetup");
    await name.fill("Lifetime");
    await see(guide.getByRole("alert")).toContainText("plan name");
    await see(button("Use this rule")).toBeDisabled();
    await name.fill("Studio");
    await see(preview).toContainText("Will Meetup stay when Studio expires?");
    await layout(page,"builder");
    if(width!==320) await scan(page,"builder");
    await page.keyboard.press("Escape");
    await see(button("What can I enter?")).toBeFocused();
    await see(editor).toHaveValue(/When Pro expires/);
    expect(writes).toEqual([]);

    const old="When Amber ends, remove all benefits. Unless a payment is pending.";
    await editor.fill(old);
    await open();
    await see(button("Replace draft")).toBeEnabled();
    await see(guide).toContainText("replaces");
    await click("Replace draft");
    await see(editor).toBeFocused();
    await see(editor).toHaveValue(/When Gold expires/);
    await click("Undo replacement");
    await see(editor).toHaveValue(old);
    await see(editor).toBeFocused();
    await open();
    await name.fill("Gold Plus");
    await focus.selectOption("Workshop");
    const copy=await preview.textContent();
    await click("Replace draft");
    await see(editor).toHaveValue(copy!);
    expect(writes).toEqual([]);
    await click("Review rule");
    await see(page.getByLabel("Gold Plus grants",{exact:true})).toHaveValue("Workshop, Office hours");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Workshop");
    expect(writes.map(s=>JSON.parse(s).text)).toEqual([copy]);
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Gold Plus expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await see(page.locator("[data-focus-answer]")).toContainText("Workshop stays");
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},50_000);

const base:RuleFields={plan:"Gold Plus",lifetime:"Workshop",recurring:"Workshop, Office hours",expiry:"associated",focus:"Workshop"};

test("a generated rule must round-trip to exactly the requested action, names and optional question",()=>{
  let checks=0;
  for(const plan of ["Gold","Gold Plus","eLearning","Studio & Office","會員 高級","Café Club","C++","Student’s Lab","2nd Year","C".repeat(64)])
    for(const name of ["Workshop","视频课程","Cafe\u0301","Founder’s Lab","C++","Z".repeat(64)])
      for(const expiry of ["associated","membership-only-v1"] as const)
        for(const focus of ["",name.normalize("NFC"),"Sessions","Drawings"]) {
          const fields={plan,expiry,focus,lifetime:name+", Sessions",recurring:name+", Drawings"};
          const result=composeRule(fields);
          expect(result.issue).toBeUndefined();
          expect(result.text?.length).toBeLessThanOrEqual(1200);
          const read=parseRule({domain:"membership",text:result.text});
          expect(read.supported).toBe(true);
          expect(read.values).toEqual({target:plan,expiry});
          expect(read.question).toEqual(focus?{target:plan,benefit:focus}:undefined);
          expect(read.mappings).toEqual({lifetime:[name.normalize("NFC"),"Sessions"],recurring:[name.normalize("NFC"),"Drawings"]});
          expect(read.clauses.map(c=>c.kind)).toEqual(["grants","grants","expiry","promise",...(focus?["question"]:[])]);
          checks++;
        }
  expect(checks).toBe(480);
});

test("the builder never drops extra clauses, stale questions or clipped conditions to make a proposal",()=>{
  const long=Array.from({length:8},(_,i)=>"L".repeat(63)+i).join(", ");
  for(const change of [
    {plan:""},{plan:"Lifetime"},{plan:"P".repeat(65)},{plan:'Gold" expires, remove all grants. "'},
    {plan:"Gold\u200bClub"},{plan:"Gold unless permitted"},{plan:"Any"},{plan:"Gold?"},{plan:"Gold. Keep lifetime access."},
    {lifetime:"Workshop, "},{recurring:"Workshop, WORKSHOP"},{lifetime:"Workshop. Keep lifetime access."},
    {lifetime:"Workshop\nCancellation stops renewal"},{recurring:"Workshop subject to renewal"},
    {focus:"Missing"},{focus:"Workshop unless renewed"},{recurring:"workshop"},{lifetime:"Workshop, Studio until Friday"},
    {lifetime:"Workshop, A,B,C,D,E,F,G,H"},{recurring:"Workshop and Chat"},{recurring:"Workshop, Chat".padEnd(1201," ")},
    {plan:"G".repeat(64),lifetime:long,recurring:long,focus:"L".repeat(63)+"1"}
  ]){
    const built=composeRule({...base,...change});
    expect(built.text,JSON.stringify(change)).toBeUndefined();
    expect(built.issue?.length).toBeGreaterThan(0);
  }
});

test("replacing a selected passage can be undone with the previous source, focus and manual purchase edits",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(4500);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const draft=page.getByLabel("Proposed rule");
    const step="When Atlas expires, remove its benefits.";
    await page.goto(pair.url);
    await click("Use a document");
    await page.getByLabel("Policy text",{exact:true}).fill(step);
    await click("Choose paragraphs");
    await click("Use selected text");
    await click("Review rule");
    const grant=page.getByLabel("Atlas grants",{exact:true});
    await grant.fill("Lab, Figure drawing");
    await page.getByLabel("Benefit to check").selectOption("Lab");
    await click("Edit rule");
    await click("What can I enter?");
    await page.getByLabel("Question about").selectOption("Workshop");
    await click("Replace draft");
    const overflow=await draft.evaluate(e=>e.scrollHeight-e.clientHeight);
    expect(overflow).toBeLessThanOrEqual(2);
    await see(page.getByRole("button",{name:"Review rule"})).toBeInViewport({ratio:1});
    await click("Undo replacement");
    await see(draft).toHaveValue(step);
    await see(page.locator(".selected-rule")).toContainText("Line 1");
    await click("Review rule");
    await see(grant).toHaveValue("Lab, Figure drawing");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Lab");
    await click("Edit rule");
    await click("What can I enter?");
    await click("Replace draft");
    await draft.fill("When Ace expires, remove its benefits.");
    await see(page.getByRole("button",{name:"Undo replacement"})).toHaveCount(0);
    await see(page.locator(".selected-rule")).toHaveCount(0);
    await click("Review rule");
    await see(page.getByLabel("Ace grants",{exact:true})).toHaveValue("Course, Chat");
    await see(page.getByLabel("Benefit to check")).toHaveValue("");
  }finally{await browser.close();await pair.stop()}
});

test.each([[320,568],[844,390]])("the rule builder keeps focused controls below its header in both directions at %i × %i",async(width,height)=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height}});
    page.setDefaultTimeout(4000);
    await page.goto(pair.url);
    await page.getByRole("button",{name:"What can I enter?"}).press("Enter");
    const dialog=page.getByRole("dialog");
    await see(dialog.getByRole("button",{name:"Use this rule"})).toBeEnabled();
    await see(dialog.getByRole("button",{name:"Close"})).toBeFocused();
    for(const key of ["Tab","Shift+Tab"]){
      for(let i=0;i<6;i++){
        await page.keyboard.press(key);
        const target=await dialog.evaluate(async el=>{
          await new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
          const control=document.activeElement as HTMLElement;
          const rect=control.getBoundingClientRect();
          const header=el.querySelector("header")!.getBoundingClientRect();
          const modal=el.getBoundingClientRect();
          return {inside:el.contains(control),name:control.closest("label")?.textContent ?? control.outerHTML.slice(0,70),
            hidden:Math.max((control.closest("header")?modal.top:header.bottom)-rect.top,rect.bottom-modal.bottom,0)};
        });
        expect(target.inside).toBe(true);
        expect.soft(target.hidden,key+" "+target.name).toBeLessThan(1);
      }
    }
  }finally{await browser.close();await pair.stop()}
});
