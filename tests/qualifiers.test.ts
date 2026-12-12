import {expect,test} from "vitest";
import {expect as see} from "@playwright/test";
import {parseRule} from "../server/language.ts";
import {analyzeMembership} from "../server/membership.ts";
import {example as purchase} from "./member-cases.ts";
import {reviewNames} from "../client/NameWarning.tsx";
import {startsCondition} from "../client/document.ts";
import {addBenefits,composeRule} from "../client/template.ts";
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

const triggers=[
  "once payment clears","upon payment","as of December","on successful payment",
  "on receipt of payment","on approval","on renewal","on full payment",
  "up to 30 days","up to two weeks","up-to-7-business-days","within one calendar month",
  "for an hour","for 12 months","until the appeal ends","while payment clears",
  "before activation","after a refund","provided payment arrives"
];

test("an activation event or time limit cannot split a shared benefit into two different names",async()=>{
  for(const phrase of triggers) {
    const title="Workshop "+phrase;
    const text="Lifetime grants: Workshop. Gold grants: "+title+", Chat. "+example;
    const parsed=parseRule({domain:"membership",text});
    expect(parsed.supported,text).toBe(false);
    expect(parsed.mappings,text).toBeUndefined();
    expect(parsed.issues.join(" "),text).toContain("condition");
    const question=example+" Will I keep "+title+" when Gold expires?";
    expect(parseRule({domain:"membership",text:question}).supported,question).toBe(false);
    expect(reviewNames([title]),title).toEqual([title]);
    expect(composeRule({plan:"Gold",lifetime:"Workshop",recurring:title,expiry:"associated",focus:""}).text,title).toBeUndefined();
    const result=await analyzeMembership({...purchase("Lifetime","Gold","Workshop"),proposal:text},".");
    expect(result.verdict,text).toBe("Unknown");
    expect(result.proof).toBeNull();
  }
});

test("separate time limits require review, including numbered sections and a duration at the beginning",()=>{
  for(const phrase of [...triggers,"30 days from activation.","2 business days.","6 weeks.","３０　ｄａｙｓ."]){
    expect(startsCondition(phrase),phrase).toBe(true);
    expect(startsCondition("## 2.1 **"+phrase+"**"),phrase).toBe(true);
  }
  for(const name of ["30-day Workshop","Two Hour Class","OnceMore","On Demand","Weekend Studio","Studio 30","Payment Basics","Approval Lab"]){
    expect(reviewNames([name]),name).toEqual([]);
    const input="Lifetime grants: "+name+". Gold grants: "+name+", Chat. "+example;
    expect(parseRule({domain:"membership",text:input}).supported,name).toBe(true);
  }
});

test.each([390,1280])("a condition in the purchase list or the following paragraph stops a replay at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    page.setDefaultTimeout(4500);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const submit=button("Confirm and replay");
    const posts:string[]=[];
    page.on("request",r=>{if(r.method()==="POST")posts.push(new URL(r.url()).pathname.split("/").at(-1)!)});
    await page.goto(pair.url);
    for(const phrase of ["once payment clears","requires payment","due to an unpaid bill"]){
      const text="Lifetime grants: Workshop. Gold grants: Workshop "+phrase+", Chat. "+example;
      await page.getByLabel("Proposed rule",{exact:true}).fill(text);
      await button("Review rule").click();
      await see(page.getByRole("alert")).toContainText(phrase);
      await see(submit).toBeDisabled();
      await button("Revise proposal").click();
    }
    await button("Use a document").click();
    await page.getByLabel("Policy text",{exact:true}).fill(example+"\n\nUntil the appeal ends, keep all benefits.");
    await button("Choose paragraphs").click();
    const rows=page.getByRole("group",{name:"Policy paragraphs"}).getByRole("checkbox");
    await rows.first().check();
    await page.getByRole("checkbox",{name:/included all relevant/}).check();
    await see(button("Use selected text")).toBeDisabled();
    await button("Review line 3").click();
    await see(page.locator(".paragraphs mark")).toHaveText("Until");
    await see(rows.last()).not.toBeChecked();
    await rows.last().check();
    await button("Use selected text").click();
    await button("Review rule").click();
    await see(page.getByRole("alert")).toContainText("Until the appeal ends");
    await see(submit).toBeDisabled();
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    expect(posts).toEqual(["parse","parse","parse","parse"]);
  }finally{await browser.close();await pair.stop()}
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

const requirements=[
  "requires payment", "requiring proof of enrollment", "requires an active plan", "because payment failed",
  "due to an unpaid bill", "due-to a refund", "depending upon renewal", "depends on renewal", "dependent on payment",
  "contingent on approval", "contingent upon payment", "restricted to students", "limited to paid members",
  "available to active subscribers", "requires membership", "subject to verification"
];

test("an eligibility requirement cannot silently rename a benefit or become a question about a new benefit",async()=>{
  for(const requirement of requirements){
    const title="Workshop "+requirement;
    const question="Will I lose access to "+title+" when Gold ends?";
    const policy="Lifetime grants: Workshop. Gold grants: "+title+", Chat. "+example;
    for(const text of [question,policy,example+" "+question]){
      const parsed=parseRule({domain:"membership",text});
      expect(parsed.supported,text).toBe(false);
      expect(parsed.needsRule,text).toBeUndefined();
      expect(parsed.mappings,text).toBeUndefined();
      expect(parsed.issues.join(" "),text).toContain("condition");
    }
    expect(reviewNames([title]),title).toEqual([title]);
    expect(startsCondition("## 3.2 "+requirement),requirement).toBe(true);
    expect(composeRule({plan:"Gold",lifetime:"Workshop",recurring:title,expiry:"associated",focus:""}).text).toBeUndefined();
    const result=await analyzeMembership({...purchase("Lifetime","Gold","Workshop"),proposal:policy},".");
    expect(result.verdict,policy).toBe("Unknown");
    expect(result.proof).toBeNull();
  }
});

test("ordinary class titles remain available without an eligibility warning",()=>{
  for(const name of ["Payment Basics","Membership Workshop","Requirements Lab","Office hours","Student Workshop","Limited Edition","Access Control","Dependency Management"]){
    expect(reviewNames([name]),name).toEqual([]);
    const text="Lifetime grants: "+name+". Gold grants: "+name+", Chat. "+example;
    expect(parseRule({domain:"membership",text}).mappings).toEqual({lifetime:[name],recurring:[name,"Chat"]});
  }
});

// Each phrase can change whether the two purchases overlap. Treating it
// as part of the title instead can hide a conflict behind a clean replay.
const limits = [
  "excludes weekends","excluding Sundays","excluded on holidays","barring a refund","in case of refund",
  "in the event of cancellation","excepting renewals","except for new subscribers",
  "through the end of the term","through the semester","valid through term end","valid through the billing period",
  "on the first day","on the last business day","on the second Monday","on the final week",
  "valid to 2028","starting January","starting on September 1","starting next month","effective immediately",
  "renewed monthly","renews annually","renewed every year","renewable weekly",
  "disabled on expiry","removed on expiration","beyond expiry","valid at renewal","at expiry",
  "available weekdays","available on weekends","per semester","per academic term","per billing cycle",
  "in-case-of refund","through   the   end of term","ｂａｒｒｉｎｇ　ａ refund"
];

test("exclusions and access windows cannot turn an overlapping grant into an unrelated benefit",async()=>{
  for(const phrase of limits){
    const label="Workshop "+phrase;
    const policy="Lifetime grants: Workshop. Gold grants: "+label+", Chat. "+example;
    for(const text of [policy,forms[0](phrase),forms[1](phrase),forms[3](phrase),"Will I keep "+label+" when Gold expires?"]){
      const parsed=parseRule({domain:"membership",text});
      expect(parsed.supported,text).toBe(false);
      expect(parsed.mappings,text).toBeUndefined();
      expect(parsed.needsRule,text).toBeUndefined();
      expect(parsed.needsList,text).toBeUndefined();
      expect(parsed.issues.join(" "),text).toContain("condition");
    }
    const scenario=purchase("Lifetime","Gold","Workshop");
    scenario.facts.products[1].benefits=[label,"Chat"];
    const result=await analyzeMembership({...scenario,proposal:policy},".");
    expect(result.verdict,policy).toBe("Unknown");
    expect(result.proof).toBeNull();
  }
});

test("the document, draft builder and manual lists flag the same time or eligibility limits",()=>{
  for(const phrase of limits){
    const title="Workshop "+phrase;
    expect(startsCondition("## 3.2 **"+phrase+"**"),phrase).toBe(true);
    expect(reviewNames([title]),phrase).toEqual([title]);
    expect(composeRule({plan:"Gold",lifetime:"Workshop",recurring:title,expiry:"associated",focus:""}).text,phrase).toBeUndefined();
    expect(addBenefits("Lifetime grants: Workshop. "+example,"Gold",title).text,phrase).toBeUndefined();
  }
});

test("names can still refer to schedules or courses without limiting a grant",()=>{
  for(const label of ["Starting Blocks","Monthly archive","Through the Lens","Available Light","The First Day",
    "Effective Writing","Renewable Energy","Holiday Workshop","Weekend Pass","Term Project","Billing Basics",
    "Exclusion Lab","Semester Review","Year One","Studio 2028","Office hours","June Workshop"]){
    const text="Lifetime grants: "+label+". Gold grants: "+label+", Chat. "+example;
    expect(parseRule({domain:"membership",text}).mappings,label).toEqual({lifetime:[label],recurring:[label,"Chat"]});
    expect(reviewNames([label]),label).toEqual([]);
    expect(startsCondition(label),label).toBe(false);
  }
});

test.each([390,1280])("omitting or including a weekend exclusion prevents an unsupported verdict at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    page.setDefaultTimeout(4000);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const editor=page.getByLabel("Proposed rule",{exact:true});
    const submit=button("Confirm and replay");
    const posts:string[]=[];
    page.on("request",r=>{if(r.method()==="POST")posts.push(new URL(r.url()).pathname.split("/").at(-1)!)});
    const shared="Lifetime grants: Workshop. Gold grants: Workshop, Chat. "+example;
    await page.goto(pair.url);
    await editor.fill(shared.replace("Workshop, Chat","Workshop excludes weekends, Chat"));
    await button("Review rule").click();
    await see(page.getByRole("alert")).toContainText("excludes weekends");
    await see(submit).toBeDisabled();
    await button("Revise proposal").click();
    await button("Use a document").click();
    await page.getByLabel("Policy text",{exact:true}).fill(shared+"\n\nExcludes weekends.");
    await button("Choose paragraphs").click();
    const rows=page.getByRole("group",{name:"Policy paragraphs"}).getByRole("checkbox");
    await rows.first().check();
    await page.getByRole("checkbox",{name:/included all relevant/}).check();
    await see(button("Use selected text")).toBeDisabled();
    await button("Review line 3").click();
    await see(page.locator(".paragraphs mark")).toHaveText("Excludes");
    await see(rows.last()).not.toBeChecked();
    await rows.last().check();
    await button("Use selected text").click();
    await button("Review rule").click();
    await see(page.getByRole("alert")).toContainText("Excludes weekends");
    await see(submit).toBeDisabled();
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    expect(posts).toEqual(["parse","parse"]);
  }finally{await browser.close();await pair.stop()}
});

test.each([390,1280])("highlight only the words that may limit access, preserving the original proposal at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height:width===390?844:720}});
    page.setDefaultTimeout(4000);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const editor=page.getByLabel("Proposed rule",{exact:true});
    const posts:string[]=[];
    page.on("request",r=>{if(r.method()==="POST")posts.push(new URL(r.url()).pathname.split("/").at(-1)!)});
    const warning=page.getByRole("alert");
    await page.goto(pair.url);
    for(const [text,cues] of [
      ["Lifetime grants: Workshop. Gold grants: Workshop excludes weekends, Chat. "+example,["excludes"]],
      ["Will I keep Workshop through the end of the term when Gold expires?",["through the end of the term"]],
      ["Lifetime grants: Café. Gold grants: Cafe\u0301, Photo Lab ＥＸＣＬＵＤＥＳ weekends. "+example,["ＥＸＣＬＵＤＥＳ"]],
      [example+"\nUnless a refund is pending. Subject to approval.",["Unless","pending","Subject to"]],
      ["When “Gold Plus” expires, remove all “Gold Plus” benefits barring a refund.",["barring"]],
      ["Will I keep Workshop if I cancel Gold?",[]],
      ["Unclear wording. "+example,[]]
    ] as const){
      await editor.fill(text);
      await button("Review rule").press("Enter");
      await see(warning).toBeVisible();
      await see(warning.locator("mark")).toHaveText([...cues],{timeout:1200});
      if(cues.length)await see(page.getByRole("heading",{level:1})).toHaveText("Review the rule");
      await see(button("Confirm and replay")).toBeDisabled();
      await see(page.locator("[data-verdict]")).toHaveCount(0);
      const parsed=parseRule({domain:"membership",text});
      expect(await warning.locator("p").allTextContents()).toEqual(parsed.issues);
      await button("Revise proposal").press("Enter");
      await see(editor).toBeFocused();
      await see(editor).toHaveValue(text);
    }
    expect(posts).toEqual(Array(7).fill("parse"));
  }finally{await browser.close();await pair.stop()}
});

test("keep numbered conditions intact without absorbing the next rule or question",()=>{
  const entries=[
    ["## 2.3 Excludes weekends","Excludes"],["Section 2.1 Exceptions","Exceptions"],["3.2.4) Unless paid","Unless"],
    ["# 04. **Subject to approval**","Subject to"],["1.Unless already refunded","Unless"],
    ["B. Only when the customer requests a refund","Only when"],["• 5. Provided that the account is active","Provided"],
    ["Clause 4.1.2. On the last business day","On the last business day"],["01.1) ＥＸＣＬＵＤＥＳ weekends","ＥＸＣＬＵＤＥＳ"]
  ];
  for(const [heading,word] of entries){
    expect(startsCondition(heading),heading).toBe(true);
    for(const separator of ["\n\n"," ","\r\n"]){
      const text="When Gold expires, remove all Gold benefits."+separator+heading+". Keep lifetime access. What happens to Workshop when Gold ends?";
      const parsed=parseRule({domain:"membership",text});
      expect(parsed.supported,heading).toBe(false);
      expect(parsed.issues,heading).toHaveLength(1);
      const quote=parsed.conditionQuotes?.[0];
      expect(quote,heading).toBeDefined();
      expect(parsed.issues[0].slice(quote!.at,quote!.end)).toEqual(heading);
      expect(parsed.issues[0]).toContain(word);
      expect(parsed.clauses.map(c=>c.kind)).toEqual(["expiry","promise","question"]);
      expect(parsed.question).toBeUndefined();
    }
  }
  const several=example+" Section 2.1 Exceptions. 2.2. Unless refunded. 3.1 Excludes weekends.";
  expect(parseRule({domain:"membership",text:several}).issues).toHaveLength(3);
});

test("a line break in the section label keeps the condition attached",()=>{
  for(const note of ["Section 2.3\nExcludes weekends","2.4.\nSubject to a payment","B.\nUnless a refund is pending",
    "Section\n2.1 Exceptions","## 2.3\r\n**Excludes weekends**","Clause 5.\nOn the first weekday"]){
    expect(startsCondition(note),note).toBe(true);
    const result=parseRule({domain:"membership",text:example+"\n\n"+note+".\nKeep lifetime access."});
    expect(result.supported,note).toBe(false);
    expect(result.issues,note).toHaveLength(1);
    expect(result.issues[0]).toContain(note);
    expect(result.clauses.at(-1)?.kind).toBe("promise");
  }
});

test("a section number cannot be used to skip a conflicting or unknown instruction",()=>{
  for(const rest of ["2.3 Remove only Gold grants.","Section 2.4 Silently keep access.","3) Except on weekends.",
    "01.1.2 When another plan expires, remove everything.","5. Unknown.","B. Always grant bonuses.",
    "1. Unless refunded. 2. Keep everything.","Gold grants: Workshop 2.3. Lifetime grants: Workshop."]){
    const parsed=parseRule({domain:"membership",text:example+" "+rest});
    expect(parsed.supported,rest).toBe(false);
    expect(parsed.mappings).toBeUndefined();
    expect(parsed.needsList).toBeUndefined();
  }
  const plain=parseRule({domain:"membership",text:"Lifetime grants: Studio 21. Gold grants: Studio 21, Photo Lab. "+example});
  expect(plain.supported).toBe(true);
  expect(plain.conditionQuotes).toBeUndefined();
});

test.each([
  ["## 2.3 Excludes weekends","line 3","3","3"],
  ["## 2.3\nExcludes weekends","lines 3–4","4","3–4"]
])("a numbered exception stays one warning with its full reference on %s",async(heading,range,line,lines)=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(4000);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const policy="Lifetime grants: Workshop. Gold grants: Workshop, Chat. "+example+"\n\n"+heading+".";
    await page.goto(pair.url);
    await button("Use a document").click();
    await page.getByLabel("Policy text",{exact:true}).fill(policy);
    await button("Choose paragraphs").click();
    await page.locator(".paragraphs input").first().check();
    await see(button("Use selected text")).toBeDisabled();
    await see(page.getByRole("dialog").getByRole("alert")).toContainText(range,{timeout:1000});
    await button("Review line "+line).click();
    await see(page.locator(".paragraphs mark")).toHaveText("Excludes");
    await page.locator(".paragraphs input").last().check();
    await button("Use selected text").click();
    await button("Review rule").click();
    const warning=page.getByRole("alert");
    await see(warning).toContainText(heading,{timeout:1500});
    await see(warning.locator("p")).toHaveCount(1);
    await see(warning.locator("mark")).toHaveText("Excludes");
    await see(button("Confirm and replay")).toBeDisabled();
    await see(page.locator(".selected-rule")).toContainText("Lines 1, "+lines);
    await button("Revise proposal").click();
    await see(page.getByLabel("Proposed rule")).toHaveValue(policy);
  }finally{await browser.close();await pair.stop()}
});
