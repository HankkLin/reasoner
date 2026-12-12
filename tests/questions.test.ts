import {expect, test} from "vitest";
import {expect as see} from "@playwright/test";
import {parseRule} from "../server/language.ts";
import {analyzeMembership} from "../server/membership.ts";
import {example} from "./member-cases.ts";
import {openBrowser,testPreview} from "./support.ts";
import {trackErrors} from "./journey.ts";
import {layout,scan} from "./accessibility.ts";
import {composeRule} from "../client/template.ts";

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

const firstQuestion='Will I lose access to Workshop when "Gold Plus" expires?';
test("only an unambiguous question on its own can open a blank rule form",async()=>{
  for(const [text,target,benefit] of [
    [question,"Gold","Workshop"],[firstQuestion,"Gold Plus","Workshop"],
    ["Which benefits stay once Premium ends?","Premium",""],
    ["Question: Do I keep Café when the Atlas plan expires?","Atlas","Café"]
  ]){
    const parsed=read(text);
    expect(parsed).toMatchObject({supported:false,values:{},needsRule:{target,benefit}});
    expect(parsed.question).toBeUndefined();
    expect(parsed.issues.join(" ")).toContain(target);
    expect(parsed.issues.join(" ")).not.toContain("Pro expires");
    const answer=await analyzeMembership({...example("Lifetime",target),proposal:text},".");
    expect(answer.verdict).toBe("Unknown");
    expect(answer.proof).toBeNull();
  }
  for(const text of [policy+" "+question, question+" Unless my refund clears.",question+"\n"+question,
    "Lifetime grants: Workshop. "+question,"Keep lifetime access. "+question,question+" Also end access.",
    "Will it stay when Gold expires?","Will I keep Workshop if Gold ends?","Will Workshop stay when it expires?"]){
    expect(read(text).needsRule,text).toBeUndefined();
  }
});

test("completing a question preserves its words and requires an action and both lists",()=>{
  const fields={plan:"Gold Plus",lifetime:"Workshop",recurring:"Workshop, Chat",focus:"Workshop",expiry:"associated"} as const;
  for(const expiry of ["associated","membership-only-v1"] as const){
    const {text}=composeRule({...fields,expiry},firstQuestion);
    expect(text?.startsWith(firstQuestion+"\n")).toBe(true);
    const result=read(text!);
    expect(result).toMatchObject({supported:true,question:{target:"Gold Plus",benefit:"Workshop"},
      mappings:{lifetime:["Workshop"],recurring:["Workshop","Chat"]},values:{target:"Gold Plus",expiry}});
    expect(result.clauses.map(c=>c.kind)).toEqual(["question","grants","grants","expiry"]);
  }
  for(const overrides of [{expiry:""},{lifetime:""},{recurring:""},{plan:"Silver"},{focus:"Chat"},
    {recurring:"Workshop upon payment"}, {lifetime:"Museum",recurring:"Theater"},
    {recurring:"Access to Workshop, Workshop"}] as const){
    expect(composeRule({...fields,...overrides},firstQuestion).text).toBeUndefined();
  }
  for(const original of [firstQuestion+" Unless paid.",question,firstQuestion+" "+firstQuestion,firstQuestion+" ".repeat(1190)]){
    expect(composeRule(fields,original).text).toBeUndefined();
  }
  const plural="What will I keep when Gold expires?";
  const all=composeRule({...fields,plan:"Gold",focus:""},plural).text;
  expect(read(all!).question).toEqual({target:"Gold",benefit:""});
});

test("question-first drafts keep the plan, benefit, action and original words across 1,890 combinations",()=>{
  const plans=["Gold","GOLD","Silver Pro","Student’s Circle","R&D Plus","eLearning Center","A".repeat(64),"会员 高级","C++"];
  const labels=["Workshop","C++","Founder’s Kit","Cafe\u0301","Office hours","写真","Z".repeat(64)];
  let drafts=0;
  for(const plan of plans) for(const label of labels){
    const token=plan==="Gold" || plan==="GOLD" ? plan : '"'+plan+'"';
    const name=label.normalize("NFC");
    const events=["when "+token+" expires","after my "+token+" membership ends","once the "+token+" subscription runs out"];
    const single=["Will I keep "+label,"Do I still keep "+label,"Will I lose access to "+label,
      "What happens to "+label,"Will "+label+" stay","Can I access "+label,
      "Will "+label+" still be available","Will I still have access to "+label];
    const all=["Which benefits stay","What will I lose"];
    for(const form of [...single,...all]) for(const event of events){
      const original=form+" "+event+"?";
      const focus=all.includes(form)?"":name;
      const seed={plan,focus,lifetime:label,recurring:label+", Digital archive"};
      expect(read(original),original).toMatchObject({supported:false,needsRule:{target:plan,benefit:focus}});
      for(const expiry of ["associated","membership-only-v1"] as const){
        const {text}=composeRule({...seed,expiry},original);
        expect(text?.startsWith(original+"\n"),original).toBe(true);
        expect(read(text!),original).toMatchObject({supported:true,values:{target:plan,expiry},
          question:{target:plan,benefit:focus},mappings:{lifetime:[name],recurring:[name,"Digital archive"]}});
        drafts++;
      }
      for(const extra of [" Unless their renewal failed.","\n"+original," Recordings require a receipt."]){
        const parsed=read(original+extra);
        expect(parsed.needsRule,original+extra).toBeUndefined();
        expect(parsed.supported,original+extra).toBe(false);
      }
      for(const extra of [" once payment clears"," on receipt of payment"," for 3 months"])
        expect(composeRule({...seed,lifetime:label+extra,expiry:"associated"},original).text,original+extra).toBeUndefined();
    }
  }
  expect(drafts).toBe(3780);
});

test("a specific exception gets a review warning even when the plan and action are already clear",()=>{
  for(const detail of ["Unless the customer has a refund pending","Except during a trial","While a dispute is open"]){
    const parsed=read(policy+" "+detail+".");
    expect(parsed.supported).toBe(false);
    expect(parsed.issues).toHaveLength(1);
    expect(parsed.issues[0]).toContain(detail);
    expect(parsed.issues[0]).toContain("condition");
    expect(parsed.issues[0]).not.toContain("Name the membership");
    expect(parsed.needsRule).toBeUndefined();
  }
});

test.each([320,390,1280])("start with a question, enter the actual policy and undo without losing the question at %ipx",async width=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width,height:width===320?568:width===390?844:720}});
    page.setDefaultTimeout(4800);
    const errors=trackErrors(page),posts:string[]=[];
    page.on("request",r=>{if(r.method()==="POST")posts.push(new URL(r.url()).pathname.split("/").at(-1)!)});
    const btn=(name:string)=>page.getByRole("button",{name,exact:true});
    const click=(name:string)=>btn(name).click();
    const field=(name:string)=>page.getByRole("textbox",{name,exact:true});
    const editor=field("Proposed rule");
    const dialog=page.getByRole("dialog");
    const open=btn("Add missing details");
    const apply=btn("Add to draft");
    const confirm=btn("Confirm and replay");
    const action=dialog.getByRole("combobox",{name:"At expiry",exact:true});
    await page.goto(pair.url);
    await editor.fill(firstQuestion);
    await click("Review rule");
    await see(open).toBeVisible({timeout:1650});
    await see(page.getByRole("alert")).toHaveCount(0);
    await see(confirm).toHaveCount(0);
    await see(page.getByRole("heading",{name:/What happens when Gold Plus expires/})).toBeVisible();
    await see(open).toBeInViewport({ratio:1,timeout:1400});
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await open.press("Enter");
    await see(dialog).toContainText(firstQuestion);
    await see(action).toHaveValue("");
    await see(field("Lifetime benefits")).toHaveValue("");
    await see(field("Plan benefits")).toHaveValue("");
    await see(apply).toBeDisabled();
    await field("Lifetime benefits").fill("Workshop");
    await page.keyboard.press("Escape");
    await see(open).toBeFocused();
    await open.click();
    await see(field("Lifetime benefits")).toHaveValue("");
    for(const undo of [true,false]){
      await field("Lifetime benefits").fill("Recordings");
      await field("Plan benefits").fill("Chat");
      await see(apply).toBeDisabled();
      await action.selectOption(undo?"membership-only-v1":"associated");
      await see(dialog.getByRole("alert")).toContainText("Workshop");
      await field("Lifetime benefits").fill("Workshop");
      await field("Plan benefits").fill("Workshop once payment clears, Chat");
      await see(dialog.getByRole("alert")).toContainText("condition");
      await see(apply).toBeDisabled();
      await field("Plan benefits").fill("Workshop, Chat");
      await see(apply).toBeEnabled();
      await see(dialog.locator("[data-template]")).toContainText(firstQuestion);
      if(width>=390) await see(apply).toBeInViewport({ratio:1,timeout:1000});
      await layout(page,"complete a question");
      if(width===390 && undo) await scan(page,"complete a question");
      await apply.click();
      await see(editor).toBeFocused();
      const text=await editor.inputValue();
      expect(text.startsWith(firstQuestion+"\n")).toBe(true);
      expect(text).toContain(undo?'remove only "Gold Plus" grants':'remove all "Gold Plus" benefits');
      if(undo){
        await click("Undo replacement");
        await see(editor).toHaveValue(firstQuestion);
        await click("Review rule");
        await open.click();
      }
    }
    expect(posts).toEqual(["parse","parse"]);
    await click("Review rule");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Workshop");
    await see(field("Gold Plus grants")).toHaveValue("Workshop, Chat");
    await see(confirm).toBeEnabled();
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await confirm.click();
    await page.getByRole("button",{name:/Gold Plus expires/}).click();
    await see(page.locator("[data-focus-answer]")).toContainText("Workshop is lost");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await see(page.locator("[data-focus-answer]")).toContainText("Workshop stays");
    await click("Edit rule");
    await editor.fill(firstQuestion+" Unless the customer has a refund pending.");
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("refund pending");
    await see(open).toHaveCount(0);
    await see(confirm).toBeDisabled();
    await click("Revise proposal");
    await click("Use a document");
    await field("Policy text").fill(firstQuestion);
    await click("Choose paragraphs");
    await click("Use selected text");
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("Gold Plus");
    await see(open).toHaveCount(0);
    await see(confirm).toBeDisabled();
    expect(posts.filter(v=>v!=="parse")).toEqual(["analyze","repair"]);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},45_000);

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
      (policy+" "+question).split(". ").join(".\n"),
      (policy.replace("Chat","Office hours")+" "+question).split(". ").join(".\n")]){
      await review(text);
      await see(focus).toHaveValue("Workshop");
      for(const [width,height] of [
        [1280,720],[1366,768],[1440,810],[1440,861],[1440,900],[1536,864],[1024,768],
        [1000,720],[1024,720],[1152,720],[1024,942],[1280,944],[1920,1080]
      ]){
        await page.setViewportSize({width,height});
        const box=await button("Confirm and replay").boundingBox();
        expect.soft(box!.y+box!.height,width+" × "+height).toBeLessThanOrEqual(height-4);
        const sizes=await page.locator(".confirm-grid select").evaluateAll(list=>list.map(s=>s.getBoundingClientRect().height));
        expect(sizes).toHaveLength(2);
        expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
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

test("the focus is the named benefit whether someone asks about keeping or losing access",()=>{
  const ways=[
    "Will I keep access to Workshop","Will I still keep access to Workshop","Do I keep Workshop","Do I still have access to Workshop",
    "Will I lose access to Workshop","Will I lose Workshop","Will I still be able to access Workshop","Can I still access Workshop",
    "What happens to Workshop","What happens to access to Workshop","Will Workshop still be available","Will Workshop still stay",
    "Will Workshop remain available","Will I be able to access Workshop"
  ];
  for(const words of ways){
    for(const suffix of [' when Gold expires?', ' after my Gold subscription ends?', ' once the Gold plan runs out?']) {
      const q=words+suffix;
      for(const text of [policy+" "+q,q+" "+policy]) {
        const parsed=read(text);
        expect(parsed.question,q).toEqual({target:"Gold",benefit:"Workshop"});
        expect(parsed.values).toEqual(read(policy).values);
        expect(parsed.mappings).toEqual(read(policy).mappings);
        expect(parsed.clauses.find(c=>c.kind==="question")?.meaning).toContain("Check all benefits.");
      }
    }
  }
  for(const q of ["Which benefits will I lose","What will I lose","Which benefits end"]){
    expect(read(policy+" "+q+" when Gold expires?").question).toEqual({target:"Gold",benefit:""});
  }
  expect(read(rule+" Will I lose access to Office hours after Gold ends?").question?.benefit).toBe("Office hours");
});

test("questions about loss cannot drop exceptions, combine alternatives or guess between two real names",()=>{
  for(const words of ["Will I lose access to","Will I lose access to access","Will I not lose access to Workshop",
    "Will I lose access to Workshop or Chat","Do I keep Workshop unless refunded","Will I lose access to Workshop and Chat",
    "What happens to Workshop pending a refund","What happens to Workshop only on Sundays","Can I still access everything",
    "Will Workshop and Chat remain available","Can I still access it","Will I lose access to my other purchase",
    "Will I lose access to Workshop for one day","Will I lose Workshop if I cancel","Will I lose access to Workshop when Gold expires? Will I keep Workshop"]) {
    const out=read(policy+" "+words+" when Gold expires?");
    expect(out.supported,words).toBe(false);
    expect(out.question,words).toBeUndefined();
  }
  const collision=policy.replace("Workshop, Chat","Workshop, Access to Workshop");
  const unclear=read(collision+" Will I keep access to Workshop when Gold expires?");
  expect(unclear.supported).toBe(false);
  expect(unclear.issues.join(" ")).toContain("two benefit names");
  expect(unclear.question).toBeUndefined();
  expect(unclear.mappings).toBeUndefined();
  expect(read(collision+" Will Workshop stay when Gold expires?").question?.benefit).toBe("Workshop");
  expect(read(collision+" Will Access to Workshop stay when Gold expires?").question?.benefit).toBe("Access to Workshop");
});

test("a loss question gets a direct outcome and changing the focus does not hide another conflict",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(4500);
    const errors=trackErrors(page);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const editor=page.getByLabel("Proposed rule");
    const focus=page.getByLabel("Benefit to check");
    const answer=page.locator("[data-focus-answer]");
    await page.goto(pair.url);
    for(const [ask,benefit,before,after] of [
      ["Will I lose access to Workshop","Workshop","Workshop is lost","Workshop stays"],
      ["What happens to Chat","Chat","Chat ends with","Chat ends with"]
    ]) {
      const text=(policy+" "+ask+" when Gold expires?").replaceAll("Gold","“Gold Plus”");
      await editor.fill(text);
      await click("Review rule");
      await see(focus).toHaveValue(benefit);
      await click("Confirm and replay");
      await page.getByRole("button",{name:/Gold Plus expires/}).click();
      await see(page.locator("[data-verdict]")).toHaveText("Conflict");
      await see(answer).toContainText(before);
      await click("Repair rule");
      await see(page.locator("[data-verdict]")).toHaveText("Verified");
      await see(answer).toContainText(after);
      await click("Undo repair");
      await see(answer).toContainText(before);
      await click("Edit rule");
    }
    await editor.fill(policy+" Will I lose access to Workshop when I cancel Gold?");
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("cancel Gold");
    await see(answer).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {await browser.close();await pair.stop()}
},45_000);

test("a second real name introduced while editing needs an explicit choice before replay",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(4500);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    const confirm=page.getByRole("button",{name:"Confirm and replay"});
    const select=page.getByLabel("Benefit to check");
    const plan=page.getByLabel("Gold grants",{exact:true});
    await page.goto(pair.url);
    await page.getByLabel("Proposed rule").fill(policy+" Question: Will I keep access to Workshop when Gold expires?");
    await click("Review rule");
    await see(select).toHaveValue("Workshop",{timeout:1400});
    await plan.fill("Workshop, Access to Workshop");
    await see(page.getByRole("alert")).toContainText("two benefit names");
    await see(confirm).toBeDisabled();
    await select.selectOption("Workshop");
    await see(confirm).toBeEnabled();
    await plan.fill("Access to Workshop, Workshop");
    await see(confirm).toBeDisabled();
    await select.selectOption("Access to Workshop");
    await see(confirm).toBeEnabled();
    await see(page.locator("[data-question-edit]")).toContainText("Access to Workshop");
    await confirm.click();
    await page.getByRole("button",{name:/Gold expires/}).click();
    await see(page.locator("[data-focus-answer]")).toContainText("Access to Workshop ends with Gold");
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await click("Repair rule");
    await see(page.locator("[data-focus-answer]")).toContainText("Access to Workshop ends with Gold");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
  }finally{await browser.close();await pair.stop()}
});

test("questions about stopping renewal explain the time boundary and never supply an expiry",async()=>{
  for(const q of [
    "Will Workshop stay if I cancel Gold?",
    "When I cancel Gold, will my student lose Workshop?",
    "Do I keep Workshop after I’ve cancelled my plan?",
    "What happens to Workshop after cancellation?",
    "When the customer cancels Gold, what happens to Workshop?",
    "If I stop renewal, will I keep Workshop when Gold expires?",
    "Will I lose Workshop when I turn off auto-renewal?",
    "What happens if I turn off auto renew?",
    "When I disable automatic renewal, can I still access Workshop?",
    "Is access revoked immediately on canceling my subscription?"
  ]){
    for(const text of [q,q+"\n"+policy,policy+"\n"+q]){
      const result=read(text),reason=result.issues.join(" ");
      expect(result.supported,q).toBe(false);
      expect(result.needsRule).toBeUndefined();
      expect(result.question).toBeUndefined();
      expect(reason,q).toContain(q);
      expect(reason,q).toContain("stops renewal");
      expect(reason,q).toContain("paid period ends");
      expect(reason,q).not.toContain("just a name");
    }
    const blocked=await analyzeMembership({...example(),proposal:(q+"\n"+rule).replaceAll("Gold","Pro")},".");
    expect(blocked.verdict).toBe("Unknown");
    expect(blocked.proof).toBeNull();
  }
  expect(read("Will I keep Cancellation Toolkit when Gold expires?").needsRule?.benefit).toBe("Cancellation Toolkit");
  expect(read(policy+" Cancellation stops renewal. "+question).supported).toBe(true);
});

test("a cancellation question keeps the original policy and asks for clarification before replay",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const editor=page.getByRole("textbox",{name:"Proposed rule"});
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const calls:string[]=[],errors=trackErrors(page);
    page.on("request",r=>{if(r.method()==="POST")calls.push(r.url().split("/").at(-1)!)});
    await page.goto(pair.url);
    const draft="Will Workshop stay if I cancel Gold?\n"+policy;
    await editor.fill(draft);
    await button("Review rule").click();
    const alert=page.getByRole("alert");
    await see(alert).toContainText("stops renewal",{timeout:1400});
    await see(alert).toContainText("paid period ends");
    await see(alert).toContainText("immediately");
    await see(button("Confirm and replay")).toBeDisabled();
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await layout(page,"cancellation on a phone");
    await scan(page,"cancellation on a phone");
    await button("Revise proposal").press("Enter");
    await see(editor).toBeFocused();
    await see(editor).toHaveValue(draft);
    expect(calls).toEqual(["parse"]);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});
