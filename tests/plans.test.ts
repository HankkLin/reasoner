import { expect, test } from "vitest";
import { expect as see } from "@playwright/test";
import { parseRule } from "../server/language.ts";
import { analyzeMembership } from "../server/membership.ts";
import { example } from "./member-cases.ts";
import { broad, narrow } from "./language-cases.ts";
import { layout, scan } from "./accessibility.ts";
import { openBrowser, testPreview } from "./support.ts";
import { trackErrors } from "./journey.ts";

const interpret=(text:string)=>parseRule({domain:"membership",text});
const quote=(name:string)=>"“"+name+"”";
const policy=(name:string)=>[
  "Lifetime grants: Workshop.", quote(name)+" grants: Workshop, Chat.",
  'When "'+name+'" expires, remove all '+quote(name)+" benefits.",
  "Keep lifetime access.", "Will Workshop stay when "+quote(name)+" expires?"
].join("\n");

test("a quoted plan holds its identity in lists, expiry actions and questions",()=>{
  const names=["Gold Plus","Gold+","Gold & Silver","Live Lab 2028","C++ 101","Café Club","Cafe\u0301 Club",
    "Student’s Studio","Rock 'n' Roll","会员 高级","Case_Sensitive","eLearning Club","2nd Group","A".repeat(64)];
  for(const name of names) {
    const target=name.normalize("NFC");
    const read=interpret(policy(name));
    expect(read,name).toMatchObject({supported:true,values:{target,expiry:"associated"},
      mappings:{lifetime:["Workshop"],recurring:["Workshop","Chat"]},question:{benefit:"Workshop",target}});
    expect(read.text).toBe(policy(name));
    expect(read.clauses.map(c=>c.original)).toEqual(policy(name).split(/\.?\n/));
    for(const [cases,expiry] of [[broad,"associated"],[narrow,"membership-only-v1"]] as const) {
      for(const sentence of cases) {
        const full=sentence.replace(/\b(Pro|Gold|Plus|Premium)\b/g,()=>quote(name));
        const parsed=interpret(full);
        expect(parsed.supported,full).toBe(true);
        expect(parsed.values,full).toEqual({target,expiry});
      }
    }
  }
  expect(interpret('On "Gold Plus"’s expiry, take away “Gold Plus”-only perks.').values)
    .toEqual({target:"Gold Plus",expiry:"membership-only-v1"});
  expect(interpret('When "Gold Plus" expires, don’t remove shared access. Revoke only "Gold Plus" grants.').supported).toBe(true);
});

test("a quotation cannot hide a different plan, a condition or an incomplete name",async()=>{
  for(const text of [
    ...["", " ", " Gold","Gold ","Lifetime","it","Gold @ Plus","Gold\tPlus","Gold\u200bPlus","Gold\u202ePlus",
      "Gold if frozen","Gold unless refunded","Gold only when approved","Gold subject to approval","Gold except trials",
      "Gold, Chat","A".repeat(65),'Gold" "Plus',"Gold“Plus","Pro. Keep lifetime access","Gold\nPlus"].map(policy),
    'When "Gold Plus" expires, remove all Gold benefits.',
    'When "Gold Plus" expires, remove all “Gold” benefits.',
    'When Gold expires, remove all "Gold Plus" benefits.',
    'When "Gold Plus” expires, remove all benefits.',
    'When “Gold Plus" expires, remove all benefits.',
    'When “Gold Plus expires, remove all benefits.',
    'When Gold Plus expires, remove all benefits.',
    'When "Gold Plus" expires, remove all @ benefits.',
    'When "Gold Plus" expires, remove all "Gold Plus" benefits unless approved.',
    'When "Gold Plus" expires, remove "Gold Plus"only perks.',
    policy("Gold Plus").replace("“Gold Plus” grants","“Silver Plus” grants"),
    policy("Gold Plus").replace("when “Gold Plus” expires?","when “Gold” expires?"),
    policy("Gold Plus")+'\n"Gold Plus" grants: Video.',
    policy("Gold Plus")+'\nWhen "Gold Max" expires, remove all benefits.'
  ]) {
    const parsed=interpret(text);
    expect(parsed.supported,text).toBe(false);
    expect(parsed.mappings,text).toBeUndefined();
    expect(parsed.question,text).toBeUndefined();
    const input=example("Lifetime","Gold Plus");
    expect((await analyzeMembership({...input,proposal:text},".")).verdict,text).toBe("Unknown");
  }
});

test.each([390,1280])("trace the full plan name through review, expiry, repair and editing at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    page.setDefaultTimeout(4500);
    const errors=trackErrors(page);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const draft=page.getByLabel("Proposed rule");
    const plan=width===390?"會員 進階":"Studio & Office";
    await page.goto(pair.url);
    await click("What can I enter?");
    await see(page.getByRole("dialog")).toContainText("“Gold Plus”");
    await page.keyboard.press("Escape");
    await draft.fill(policy(plan));
    await click("Review rule");
    await see(page.getByLabel(plan+" grants",{exact:true})).toHaveValue("Workshop, Chat");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Workshop");
    await click("How this was read");
    await see(page.locator('[data-clause="expiry"]')).toContainText("associated with "+plan);
    await page.keyboard.press("Escape");
    await click("Confirm and replay");
    await page.getByRole("button",{name:new RegExp(plan+" expires")}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await see(page.locator('[data-grant="'+plan+' → Chat"]')).toHaveAttribute("data-state","ended");
    await see(page.locator("[data-focus-answer]")).toContainText("Workshop stays");
    await layout(page,"quoted membership");
    if(width===390) await scan(page,"quoted membership");
    await click("Edit rule");
    await draft.fill(policy(plan).replace("when "+quote(plan)+" expires?","when Studio expires?"));
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("Use the same plan");
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await see(page.getByRole("button",{name:"Confirm and replay"})).toBeDisabled();
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},40_000);

test("expiry choices remain readable with a long name at 320px",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:320,height:640}});
    page.setDefaultTimeout(4500);
    const plan="Community club "+"A".repeat(49);
    await page.goto(pair.url);
    await page.getByLabel("Proposed rule").fill(policy(plan));
    await page.getByRole("button",{name:"Review rule"}).click();
    const action=page.getByRole("combobox",{name:"At expiry",exact:true});
    const overflows=await action.evaluate(node=>{
      const select=node as HTMLSelectElement;
      const font=getComputedStyle(select);
      const ctx=document.createElement("canvas").getContext("2d")!;
      ctx.font=font.font;
      const available=select.clientWidth-parseFloat(font.paddingLeft)-parseFloat(font.paddingRight)-20;
      return [...select.options].filter(option=>ctx.measureText(option.text).width>available).map(option=>option.text);
    });
    expect(overflows).toEqual([]);
    await see(page.locator(".confirm-grid")).toContainText("Access lasts until "+plan+" expires.");
    await action.selectOption("membership-only-v1");
    await page.getByRole("button",{name:"How this was read"}).click();
    await see(page.locator("[data-overrides]")).toContainText("Remove only "+plan+" grants");
    await page.keyboard.press("Escape");
    await layout(page,"long quoted plan");
  }finally{await browser.close();await pair.stop()}
});
