import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { expect as see } from "@playwright/test";
import { examples } from "../client/examples.ts";
import { composeRule } from "../client/template.ts";
import { parseRule } from "../server/language.ts";
import { openBrowser, testPreview } from "./support.ts";
import { trackErrors } from "./journey.ts";

const parse=(text:string)=>parseRule({domain:"membership",text});
const rule="When Pro expires, remove all Pro benefits.";
const policy="Lifetime grants: Course. Pro grants: Course, Chat. "+rule;
const speech="When Pro ends, what do they get to keep?";
const film="When Pro runs out, what do they get to keep?";
const headline=examples.membership.title;
const creator="When Pro expires, will my student keep access to Course?";

test("the three-minute pitch and the membership headline ask about all benefits",()=>{
  expect(readFileSync("docs/DEMO.md","utf8")).toContain(speech);
  for (const question of [speech,film,headline,"What do I get to keep when my Pro plan ends?",
    "When Pro runs out what will the customer lose?", "Which benefits does a student keep once Pro expires?",
    "What will my student get to keep when Pro expires?"]) {
    expect(parse(question),question).toMatchObject({supported:false,values:{},needsRule:{target:"Pro",benefit:""}});
    const draft=composeRule({plan:"Pro",focus:"",lifetime:"Course",recurring:"Course, Chat",expiry:"associated"},question);
    expect(draft.text).toBe(question+"\n"+policy.replaceAll(". ",".\n"));
    expect(parse(draft.text!)).toMatchObject({supported:true,values:{target:"Pro",expiry:"associated"},
      question:{target:"Pro",benefit:""},mappings:{lifetime:["Course"],recurring:["Course","Chat"]}});
  }
});

test("placing expiry before or after a creator’s question keeps the plan, action and benefit",()=>{
  const phrases=["Will my customer keep access to Course","Does the student still have access to Course",
    "Will a member lose access to Course","Will the subscriber lose Course",
    "Can my student still access Course","Will a student still be able to access Course",
    "Will I lose access to Course","What happens to Course","Will Course stay",
    "Will my student still get to keep Course","Does a customer lose access to Course","Will I get to keep access to Course"];
  for (const target of ["Pro","Gold Plus","Café Club"]) {
    const token=target==="Pro"?target:"“"+target+"”";
    const text=policy.replaceAll("Pro",token);
    for(const event of ["when "+token+" expires","after the "+token+" membership ends","once "+token+" runs out"]) {
      for(const phrase of phrases) for(const q of [phrase+" "+event+"?",event+", "+phrase+"?", "Question: "+event+" "+phrase+"?"]) {
        const focus={target,benefit:"Course"};
        expect(parse(q).needsRule,q).toEqual(focus);
        for(const full of [q+"\n"+text,text+" "+q]){
          const answer=parse(full);
          expect(answer,q).toMatchObject({supported:true,question:focus,values:{target,expiry:"associated"},
            mappings:{lifetime:["Course"],recurring:["Course","Chat"]}});
          expect(answer.clauses.find(c=>c.kind==="question")?.original).toBe(q);
        }
      }
    }
  }
});

test("a second event, a group, a condition or a second reading cannot be discarded",()=>{
  for(const q of ["When Pro expires, will my student keep Course unless a refund is pending?",
    "Once Pro ends, will the student keep Course or Chat?", "If Pro expires, does the member keep Course?",
    "When Pro expires, will my students keep Course?", "When Pro ends, will a student stay?",
    "Will the customer remain when Pro ends?", "Will students still be available when Pro ends?",
    "When Pro ends, will a customer keep Course due to an unpaid bill?", "When Pro expires, do all students keep Course?",
    "When Pro ends, what do they get to keep while a dispute is open?",
    "When Pro ends, will my customer not keep Course?", "When Pro expires, will they keep it?",
    "When it ends, does the customer keep Course?", "When Pro ends, will Course stay after Silver ends?",
    "When Pro ends, will I keep Course when Pro expires?", "When Pro ends, will Course stay? Unless paid.",
    "When I cancel Pro, will my customer lose Course?", "Will the student lose Course before Pro ends?"]){
    expect(parse(q).needsRule,q).toBeUndefined();
    const result=parse(policy+" "+q);
    expect(result.supported,q).toBe(false);
    expect(result.question,q).toBeUndefined();
  }
  // A person is not a benefit, but an explicit product label can be “Members”.
  expect(parse("Will I keep access to Members when Pro ends?").needsRule).toEqual({target:"Pro",benefit:"Members"});
  const different=parse(policy+" "+creator.replace("Pro","Silver"));
  expect(different.supported).toBe(false);
  expect(different.issues.join(" ")).toContain("Silver");
  for(const q of [creator,"Does a member keep access to Course after Pro ends?"]){
    const ambiguous=parse(policy.replace("Course, Chat","Course, Access to Course")+" "+q);
    expect(ambiguous.supported).toBe(false);
    expect(ambiguous.issues.join(" ")).toContain("two benefit names");
  }
});

test.each([390,1280])("a pitch question needs the purchase facts, then shows the effect of repair at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    page.setDefaultTimeout(4500);
    const errors=trackErrors(page);
    const editor=page.getByLabel("Proposed rule",{exact:true});
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const click=(name:string)=>button(name).click();
    const focus=page.getByLabel("Benefit to check");
    await page.goto(pair.url);
    for(const q of [width===390?headline:speech,creator]){
      await editor.fill(q);
      await click("Review rule");
      await see(button("Add missing details")).toBeVisible({timeout:1800});
      await see(page.locator("[data-verdict]")).toHaveCount(0);
      await click("Add missing details");
      await see(page.locator("[data-question]")).toHaveText(q);
      await see(button("Add to draft")).toBeDisabled();
      await page.getByRole("combobox",{name:"At expiry",exact:true}).selectOption("associated");
      await page.getByLabel("Lifetime benefits",{exact:true}).fill("Course");
      await page.getByLabel("Plan benefits",{exact:true}).fill("Course, Chat");
      await click("Add to draft");
      await see(editor).toHaveValue(q+"\n"+policy.replaceAll(". ",".\n"));
      await click("Review rule");
      await see(focus).toHaveValue(q===creator?"Course":"");
      if(q===creator){
        await page.getByLabel("Pro grants",{exact:true}).fill("Course, Chat, Access to Course");
        await see(button("Confirm and replay")).toBeDisabled();
        await see(page.getByRole("alert")).toContainText("two benefit names");
        await focus.selectOption("Course");
      }
      await click("Confirm and replay");
      await page.getByRole("button",{name:/Pro expires/}).click();
      await see(page.locator("[data-verdict]")).toHaveText("Conflict");
      if(q===creator) await see(page.locator("[data-focus-answer]")).toContainText("Course is lost");
      await click("Repair rule");
      await see(page.locator("[data-verdict]")).toHaveText("Verified");
      await see(page.locator('[data-grant="Lifetime → Course"]')).toHaveAttribute("data-state","active");
      await see(page.locator('[data-grant="Pro → Chat"]')).toHaveAttribute("data-state","ended");
      if(q===creator) await see(page.locator("[data-focus-answer]")).toContainText("Course stays");
      await click("Edit rule");
    }
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},30_000);
