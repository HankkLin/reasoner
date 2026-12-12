import { expect, test } from "vitest";
import { expect as see } from "@playwright/test";
import { analyzeMembership } from "../server/membership.ts";
import { parseRule } from "../server/language.ts";
import { layout, scan } from "./accessibility.ts";
import { trackErrors } from "./journey.ts";
import { openBrowser, testPreview } from "./support.ts";
import { example } from "./member-cases.ts";

const rule="When Gold expires, remove all Gold benefits. Keep lifetime access.";
const facts="Lifetime grants: Studio, Tutorials. Gold grants: Studio, Chat.";
const proposal=facts+" "+rule;
const read=(text:string)=>parseRule({domain:"membership",text});

test("source mappings follow the plan name even when the expiry is written last",()=>{
  for(const text of [proposal,rule+" "+facts,["Gold grants: Studio, Chat",rule,"Lifetime grants: Studio, Tutorials"].join("\n")]) {
    expect(read(text)).toMatchObject({supported:true,text,values:{target:"Gold",expiry:"associated"},
      mappings:{lifetime:["Studio","Tutorials"],recurring:["Studio","Chat"]},issues:[]});
  }
  expect(read("Lifetime grants: Cafe\u0301. GL concepts grants: Café. "+rule).supported).toBe(false);
  expect(read("Lifetime grants: Cafe\u0301. Gold grants: Café, Office hours. "+rule).mappings)
    .toEqual({lifetime:["Café"],recurring:["Café","Office hours"]});
  expect(read(rule).mappings).toBeUndefined();
});

test.each([
  "Gold grants: Studio.", "Lifetime grants: Studio.", "Lifetime grants: Studio. Silver grants: Studio.",
  facts+" Gold grants: Audio.", facts+" Lifetime grants: Studio.", facts+" VIP grants: Studio.",
  "Lifetime grants: Studio. Gold grants: studio, Chat.", "Lifetime grants: Studio. Gold grants: Studio, Studio.",
  "Lifetime grants: Studio. Gold grants: Studio,, Chat.", "Lifetime grants: Studio. Gold grants: none.",
  "Lifetime grants: Studio. Gold grants: Studio unless refunded.",
  "Lifetime grants: Studio. Gold grants: Studio if active.",
  "Lifetime grants: Studio. Gold grants: Studio and Chat.",
  "Lifetime grants: Studio. Gold grants: Studio or Chat.",
  "Lifetime grants: Studio. Gold grants: Studio for 7 days.",
  "Lifetime grants: Studio. Gold grants: Studio, do not revoke it.",
  "Lifetime grants: Studio. Gold grants: Studio, Chat only after July.",
  "Lifetime grants: Studio. Gold grants: A, B, C, D, E, F, G, H, I.",
  "Lifetime grants: Studio. Gold grants: Studio, "+"A".repeat(65)+".",
  "Lifetime grants: Studio. Gold grants: Stu\u200bdio.",
])("blocks partial or ambiguous written mappings %s",async text=>{
  const parsed=read(rule+" "+text);
  expect(parsed.supported).toBe(false);
  expect(parsed.issues.length).toBeGreaterThan(0);
  expect(parsed.mappings).toBeUndefined();
  const attempt=await analyzeMembership({...example(),proposal:("When Pro expires, remove all Pro benefits. "+text.replaceAll("Gold","Pro"))},".");
  expect(attempt.verdict).toBe("Unknown");
});

test("typed benefits become reviewable facts and fresh text takes priority over old edits",async()=>{
  const pair=await testPreview();
  const browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=trackErrors(page);
    page.setDefaultTimeout(5000);
    const editor=page.getByRole("textbox",{name:"Proposed rule"});
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const life=page.getByLabel("Lifetime grants",{exact:true});
    const plan=page.getByLabel("Gold grants",{exact:true});
    await page.goto(pair.url);
    await editor.fill(proposal);
    await click("Review rule");
    await see(life).toHaveValue("Studio, Tutorials");
    await see(plan).toHaveValue("Studio, Chat");
    await see(page.locator("main")).toContainText("Benefits from your rule");
    const padded="Studio".padEnd(1200," ")+", Extra";
    await plan.fill(padded);
    await see(plan).toHaveValue(padded);
    await see(page.getByRole("alert")).toContainText("1,200");
    await see(page.getByRole("button",{name:"Confirm and replay"})).toBeDisabled();
    await plan.fill("Studio, Chat");
    await layout(page,"Typed grants");
    await scan(page,"Typed grants");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-summary]")).toContainText("Studio");
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await see(page.locator('[data-grant="Gold → Chat"]')).toHaveAttribute("data-state","ended");
    await see(page.locator('[data-grant="Lifetime → Tutorials"]')).toHaveAttribute("data-state","active");
    await click("Edit rule");
    await click("Review rule");
    await life.fill("Archive");
    await see(page.locator("main")).toContainText("differ from your rule");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Possible");
    await click("Edit rule");
    await click("Review rule");
    await see(life).toHaveValue("Archive");
    await click("Edit rule");
    await editor.fill(proposal.replaceAll("Studio","Handbook"));
    await click("Review rule");
    await see(life).toHaveValue("Handbook, Tutorials");
    await see(plan).toHaveValue("Handbook, Chat");
    await click("Edit rule");
    await editor.fill(rule+" Lifetime grants: Handbook.");
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("Gold grants");
    await see(page.getByRole("button",{name:"Confirm and replay"})).toBeDisabled();
    expect(errors).toEqual([]);
  } finally {await browser.close();await pair.stop();}
},90_000);

test("a long pasted exception cannot be silently truncated into a valid rule",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:360,height:760}});
    const sent:string[]=[];
    page.on("request",q=>{if(q.method()==="POST")sent.push(q.url())});
    await page.goto(pair.url);
    const input=page.getByRole("textbox",{name:"Proposed rule"});
    const text=rule.padEnd(1200," ")+"Unless the purchase was refunded.";
    await input.fill(text);
    await see(input).toHaveValue(text);
    await see(page.getByRole("alert")).toContainText("1,200");
    await see(page.getByRole("button",{name:"Review rule"})).toBeDisabled();
    await layout(page,"Long rule on a phone");
    await input.fill(rule);
    await see(page.getByRole("alert")).toHaveCount(0);
    await see(page.getByRole("button",{name:"Review rule"})).toBeEnabled();
    expect(sent).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test.each([390,1280])("restore the written lists after an edit or import without changing the expiry action at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    page.setDefaultTimeout(4500);
    const errors=trackErrors(page);
    const analyzed:Record<string,unknown>[]=[];
    page.on("request",r=>{if(r.url().endsWith("/api/analyze"))analyzed.push(r.postDataJSON())});
    await page.route("**/api/whop/**",route=>route.fulfill({json:{
      ok:true,source:"public",asOf:"2026-02-10T00:00:00.000Z",next:null,
      items:[{title:"Sample package",billing:"Fictional",experiences:["Prints","Audio"]}]
    }}));
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const click=(name:string)=>button(name).click();
    const draft=page.getByLabel("Proposed rule");
    const plan=page.getByLabel("Gold grants",{exact:true});
    const lifetime=page.getByLabel("Lifetime grants",{exact:true});
    const focus=page.getByLabel("Benefit to check");
    const reset=button("Use written lists");
    const revert=button("Undo list reset");
    await page.goto(pair.url);
    await draft.fill(proposal+" Will I lose access to Chat when Gold expires?");
    await click("Review rule");
    await see(focus).toHaveValue("Chat");
    await see(reset).toHaveCount(0);
    await page.getByLabel("At expiry").selectOption("membership-only-v1");
    await lifetime.fill("Manual, Paper");
    await plan.fill("Manual, Audio");
    await see(button("Confirm and replay")).toBeDisabled();
    await reset.press("Enter",{timeout:1300});
    await see(revert).toBeFocused();
    await see(lifetime).toHaveValue("Studio, Tutorials");
    await see(plan).toHaveValue("Studio, Chat");
    await see(focus).toHaveValue("Chat");
    await see(page.getByLabel("At expiry")).toHaveValue("membership-only-v1");
    await see(button("Confirm and replay")).toBeEnabled();
    await revert.press("Enter");
    await see(reset).toBeFocused();
    await see(lifetime).toHaveValue("Manual, Paper");
    await see(plan).toHaveValue("Manual, Audio");
    await click("Browse Whop");
    await click("Use for Gold");
    await see(plan).toHaveValue("Prints, Audio");
    await see(page.locator("main")).toContainText("Sample package");
    await reset.click();
    await see(page.locator("main")).not.toContainText("Sample package");
    await revert.click();
    await see(plan).toHaveValue("Prints, Audio");
    await see(page.locator("main")).toContainText("Sample package");
    await reset.click();
    await lifetime.fill("Studio until Friday");
    await see(revert).toHaveCount(0);
    await see(button("Confirm and replay")).toBeDisabled();
    await reset.click();
    await see(page.getByRole("checkbox")).toHaveCount(0);
    await layout(page,"restored lists");
    if(width===390)await scan(page,"restored lists");
    expect(analyzed).toEqual([]);
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await see(page.locator("[data-focus-answer]")).toContainText("Chat ends with Gold");
    expect(analyzed).toHaveLength(1);
    expect(analyzed[0].provenance).toEqual({source:"synthetic"});
    expect(JSON.stringify(analyzed[0])).not.toMatch(/Sample package|Audio|Manual|Prints|Paper/);
    await click("Edit rule");
    await draft.fill(rule);
    await click("Review rule");
    await see(plan).toHaveValue("Course, Chat");
    await see(reset).toHaveCount(0);
    await see(revert).toHaveCount(0);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},50_000);
