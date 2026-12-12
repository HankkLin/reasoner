import {expect,test} from "vitest";
import {expect as see} from "@playwright/test";
import {parseRule} from "../server/language.ts";
import {analyzeMembership} from "../server/membership.ts";
import {example as purchase} from "./member-cases.ts";
import {reviewNames} from "../client/NameWarning.tsx";
import {startsCondition} from "../client/document.ts";
import {openBrowser,testPreview} from "./support.ts";

const example="When Gold expires, remove all Gold benefits. Keep lifetime access.";
const additions = [
"subject to approval","conditional on payment","provided the account is active","with an exception","but not on Sundays",
"pending completion","pending a refund","even if refunded","if eligible","unless the customer cancels","except on Tuesdays","only after payment",
"per person","through December","while active","until Friday","during a trial","no exceptions","on weekdays only",
"when unpaid","unless a refund is pending","exclusive to adults","depending on renewal","at most twice","unless billing fails",
"only for customers over 18","upon request","as long as payment continues","on condition of renewal","after cancellation",
"without a refund","on Tuesdays","but free weekends","excluding trials","excluding prior purchases","except trials","other than the seminar",
"unless suspended","not the community","regardless of payment","on or before November","excluding holidays","when requested",
"on weekdays","valid for two months","unavailable if refunded","only to members","if the student is enrolled","subject to refund",
"over 21","excluding former members","while supplies last","unless payment stops","in exchange for credits","only on campus"
];
const forms:((extra:string)=>string)[]=[
  extra=>"Lifetime grants: Workshop "+extra+". Gold grants: Workshop, Chat. "+example,
  extra=>"Lifetime grants: Workshop. Gold grants: Workshop, "+extra+". "+example,
  extra=>"Lifetime grants: Workshop. Gold grants: Workshop, Chat "+extra+". "+example,
  extra=>example+" Will I keep Workshop "+extra+" when Gold expires?",
  extra=>"When Gold expires, remove all Gold benefits "+extra+". Keep lifetime access.",
  extra=>"When Gold expires, remove all Gold benefits. Keep lifetime access "+extra+".",
];

test("manual fields call attention to the same qualifiers, including renamed purchases",()=>{
  const labels=additions.map(extra=>"Course "+extra);
  expect(reviewNames([...labels,...labels])).toEqual(labels);
  expect(reviewNames(["C++","Terms and conditions","Course","Office hours","On Demand","Spring 2027","Photo Lab"])).toEqual([]);
});

test("conditions cannot be treated as part of a written benefit name or the question",async()=>{
  expect(additions.length).toBe(55);
  for(const word of additions) {
    for(const form of forms) {
      const text=form(word);
      const parsed=parseRule({domain:"membership",text});
      expect(parsed.supported,text).toBe(false);
      expect(parsed.question,text).toBeUndefined();
      expect(parsed.mappings,text).toBeUndefined();
      const skipped=await analyzeMembership({...purchase(),proposal:text.replaceAll("Gold","Pro")},".");
      expect(skipped.verdict,text).toBe("Unknown");
    }
  }
});

test("spacing, Markdown and width variants of a condition stay visible",()=>{
  for(const qualifier of ["SUBJECT TO APPROVAL","subject-to approval","subject     to approval",
    "ｓｕｂｊｅｃｔ ｔｏ approval","on THURSDAYS","even-if refunded","conditional upon payment","pending a review"]) {
    expect(startsCondition("## 2.3 "+qualifier),qualifier).toBe(true);
    expect(parseRule({domain:"membership",text:forms[0](qualifier)}).supported,qualifier).toBe(false);
  }
});

test("ordinary names containing related words keep their exact spelling",()=>{
  for(const label of ["Approval Lab","Subscription Basics","Through the Lens","On Demand","Sunday Workshop","Over Easy",
    "C++","Spring 2027","Studio 21","Office hours","Per Diem","Top Shelf","Monthly archive","AlwaysOn","Classroom","课程"]){
    const text="Lifetime grants: "+label+". Gold grants: "+label+", Chat. "+example+" Will I keep "+label+" after Gold expires?";
    const parsed=parseRule({domain:"membership",text});
    expect(parsed.supported,label).toBe(true);
    expect(parsed.mappings).toEqual({lifetime:[label],recurring:[label,"Chat"]});
    expect(parsed.question?.benefit).toBe(label);
  }
});

test("explain why a qualifying phrase needs review without claiming a whole list is missing",()=>{
  for(const index of [0,2,3]) {
    const parsed=parseRule({domain:"membership",text:forms[index]("subject to approval")});
    expect(parsed.issues).toHaveLength(1);
    expect(parsed.issues[0]).toContain("subject to approval");
    expect(parsed.issues[0]).toContain("condition");
    expect(parsed.issues[0]).not.toContain("Provide both lists");
  }
});

test("a qualifier in a purchase list cannot make the course look disjoint, after a previous confirmation step",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(4500);
    const input=page.getByRole("textbox",{name:"Proposed rule"});
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const submit=page.getByRole("button",{name:"Confirm and replay"});
    const messages:string[]=[];
    page.on("request",r=>{if(r.url().endsWith("/api/analyze")) messages.push("analyze")});
    await page.goto(pair.url);
    await input.fill(forms[0]("subject to approval"));
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("subject to approval");
    await see(submit).toBeDisabled();
    await click("Revise proposal");
    // A name may be entered explicitly as a literal. Keep any material
    // condition in the proposal, where unsupported language stays blocked.
    await input.fill("Lifetime grants: Approval Lab. Gold grants: Approval Lab, Chat. "+example);
    await click("Review rule");
    await see(submit).toBeEnabled();
    await click("Edit rule");
    await input.fill(example+" Will I keep Workshop pending a refund after Gold ends?");
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("pending a refund");
    await see(submit).toBeDisabled();
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    expect(messages).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});
