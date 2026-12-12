import {expect, test} from "vitest";
import {expect as see} from "@playwright/test";
import {parseRule} from "../server/language.ts";
import {analyzeMembership} from "../server/membership.ts";
import {example} from "./member-cases.ts";
import {openBrowser,testPreview} from "./support.ts";
import {trackErrors} from "./journey.ts";
import {layout,scan} from "./accessibility.ts";

const rule="When Gold expires, remove all Gold benefits. Keep lifetime access.";
const policy="Lifetime grants: Workshop. Gold grants: Workshop, Chat. "+rule;
const question="Will Workshop stay when Gold expires?";
const read=(text:string)=>parseRule({domain:"membership",text});

test.each([
  [question,"Workshop"],
  ["Question: Will I keep Workshop after my Gold membership ends?","Workshop"],
  ["Will I still have access to Office hours when the Gold plan expires?","Office hours"],
  ["Will I still keep Café when Gold lapses?","Café"],
  ["Will I keep Cafe\u0301 when Gold expires?","Café"],
  ["Will 课程 remain after GOLD runs out?","课程"],
  ["Which benefits stay when Gold expires?",""],
  ["What will I keep when Gold expires?",""],
  ["Which benefits will I keep after Gold ends?",""]
])("binds a written question to the plan without changing the operation · %s",(q,focus)=>{
  for(const text of [policy+" "+q,q+"\n"+policy]){
    const parsed=read(text);
    expect(parsed.supported).toBe(true);
    expect(parsed.question).toEqual({target:"Gold",benefit:focus});
    expect(parsed.clauses.find(c=>c.kind==="question")?.original).toBe(q);
    expect(parsed.values).toEqual(read(policy).values);
    expect(parsed.mappings).toEqual(read(policy).mappings);
  }
  expect(read(rule).question).toBeUndefined();
});

test.each([
  "Will Workshop stay when Silver expires?",
  "Will Workshop stay when it expires?",
  "Will Workshop and Chat stay when Gold expires?",
  "Will I keep Workshop, Chat when Gold expires?",
  "Will I keep anything when Gold expires?",
  "Will I keep it when Gold expires?",
  "Will I not keep Workshop when Gold expires?",
  "Will I keep Workshop only when Gold expires?",
  "Will I keep Workshop for 7 days after Gold expires?",
  "Will I keep Workshop unless refunded when Gold expires?",
  "Will Workshop stay if I cancel Gold?",
  "Will Workshop stay when Gold expires? Unless my account is on hold.",
  "Will I keep Work\u200bshop when Gold expires?",
  "Will I keep "+"z".repeat(65)+" when Gold expires?",
  question+" "+question,
  question+"\nWhat will I keep when Gold expires?",
  "Which products cost the most?"
])("blocks a different plan, extra conditions or an unclear question · %s",async q=>{
  const parsed=read(policy+" "+q);
  expect(parsed.supported).toBe(false);
  expect(parsed.issues.length).toBeGreaterThan(0);
  expect(parsed.question).toBeUndefined();
  const result=await analyzeMembership({...example(),proposal:(rule+" "+q).replaceAll("Gold","Pro")},".");
  expect(result.verdict).toBe("Unknown");
  expect(result.proof).toBeNull();
});

test("a question alone is never an expiry rule or a confirmed answer",()=>{
  expect(read(question)).toMatchObject({supported:false,values:{}});
  expect(read("Gold grants: Workshop. "+question).supported).toBe(false);
});

test.each([390,1280])("ask about one benefit, inspect the reading, repair it and change the question at %spx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    page.setDefaultTimeout(4500);
    const errors=trackErrors(page);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const ask=async(q:string)=>{
      await page.getByLabel("Proposed rule").fill(policy+"\n"+q);
      await button("Review rule").click();
    };
    const benefit=page.getByLabel("Benefit to check");
    const answer=page.locator("[data-focus-answer]");
    const modal=page.getByRole("dialog");
    const replay=async()=>{
      await button("Confirm and replay").click();
      await page.getByRole("button",{name:/Gold expires/}).click();
    };
    await page.goto(pair.url);
    await ask(question);
    await see(benefit).toHaveValue("Workshop",{timeout:1400});
    await button("How this was read").click();
    await see(modal.locator("[data-clause=question]")).toContainText(question);
    await scan(page,"interpret question");
    await page.keyboard.press("Escape");
    await replay();
    await see(answer).toContainText("Workshop is lost");
    await button("Repair rule").click();
    await see(answer).toContainText("Workshop stays");
    await button("Undo repair").click();
    await see(answer).toContainText("Workshop is lost");
    await button("Edit rule").click();
    await ask("Will I keep Chat after Gold ends?");
    await see(benefit).toHaveValue("Chat");
    await replay();
    await see(answer).toContainText("Chat ends with Gold");
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await button("Edit rule").click();
    await ask("Will I keep Studio after Gold ends?");
    await see(page.getByRole("alert")).toContainText("Studio");
    await see(button("Confirm and replay")).toBeDisabled();
    await benefit.selectOption("Workshop");
    await see(page.locator("[data-question-edit]")).toContainText("Studio");
    await button("How this was read").click();
    await see(modal.locator("[data-overrides]")).toContainText("Workshop");
    await page.keyboard.press("Escape");
    await replay();
    await see(answer).toContainText("Workshop is lost");
    await button("See evidence").click();
    await see(modal).toContainText("Focus on Workshop");
    await page.keyboard.press("Escape");
    await button("Edit rule").click();
    await ask("");
    await see(benefit).toHaveValue("");
    await button("Edit rule").click();
    await ask("Will I keep Chat when Silver expires?");
    await see(page.getByRole("alert")).toContainText("Silver");
    await see(button("Confirm and replay")).toBeDisabled();
    await see(answer).toHaveCount(0);
    await layout(page,"wrong plan");
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("a benefit chosen in the document picker can override a written question visibly",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage();
    page.setDefaultTimeout(4500);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    await page.goto(pair.url);
    await click("Use a document");
    await page.getByLabel("Policy text",{exact:true}).fill(policy+" "+question);
    await click("Choose paragraphs");
    await page.getByLabel("Benefit to check").fill("Chat");
    await click("Use selected text");
    await click("Review rule");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Chat",{timeout:1250});
    await see(page.locator("[data-question-edit]")).toContainText("Workshop");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-focus-answer]")).toContainText("Chat ends with Gold");
  }finally{await browser.close();await pair.stop()}
});

test("the plan and a benefit’s punctuation survive a question written before its rule",()=>{
  const text="Will Founder’s Studio stay after Gold expires? Lifetime grants: Founder’s Studio. Gold grants: Founder’s Studio, Chat. "+rule;
  expect(read(text)).toMatchObject({supported:true,question:{target:"Gold",benefit:"Founder’s Studio"}});
  expect(read(rule+" Will Founder’s Studio stay when Gold expires?").question?.benefit).toBe("Founder’s Studio");
  expect(read(rule+" Will Chat stay when Gold expires? Unless it was refunded.").supported).toBe(false);
});

test("three to five lines fit a 720p projector and a new list never inherits an unrelated focus",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(4200);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const review=async(text:string)=>{
      await page.getByLabel("Proposed rule").fill(text);
      await button("Review rule").click();
      await see(button("Confirm and replay")).toBeEnabled({timeout:1400});
    };
    const focus=page.getByLabel("Benefit to check");
    await page.goto(pair.url);
    for(const text of ["Lifetime grants: Workshop. Gold grants: Workshop, Chat.\n"+rule+"\n"+question,
      (policy+" "+question).split(". ").join(".\n")]){
      await review(text);
      await see(focus).toHaveValue("Workshop");
      for(const [width,height] of [[1280,720],[1366,768],[1440,810],[1440,861],[1440,900],[1536,864],[1024,768]]){
        await page.setViewportSize({width,height});
        const box=await button("Confirm and replay").boundingBox();
        expect.soft(box!.y+box!.height,width+" × "+height).toBeLessThanOrEqual(height-4);
      }
      await button("Edit rule").click();
    }
    await review(policy);
    await focus.selectOption("Chat");
    await button("Edit rule").click();
    await review(policy.replace("Chat","Studio"));
    await see(focus).toHaveValue("");
    await layout(page,"updated mappings");
  }finally{await browser.close();await pair.stop()}
});
