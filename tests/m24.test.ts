import {test,expect} from "vitest";
import {expect as see} from "@playwright/test";
import {execFileSync} from "node:child_process";
import {join} from "node:path";
import {requiredSuites} from "../scripts/gates.ts";
import {testPreview,openBrowser} from "./support.ts";
import {layout,scan} from "./accessibility.ts";
import {checkPolicy} from "../server/reason.ts";
import {certify} from "../server/certify.ts";
import {type PolicyModel} from "../server/shared/policy.ts";
import {type DocumentAnswer} from "../server/shared/documentAnswer.ts";

test("M24 verification includes both the old and document workflow checks",()=>{
  expect(requiredSuites("m24")).toEqual(expect.arrayContaining(["tests/m01.test.ts","tests/m15.test.ts",
    "tests/m19.test.ts","tests/m22.test.ts","tests/m23.test.ts","tests/m24.test.ts"]));
  expect(()=>requiredSuites("m25")).toThrow("Unknown milestone");
});

// UI integrity checks use real proofs for controlled inputs. Live model
// behavior is measured separately on previously withheld public cases.
test("a condition that settles a decision is distinct from an approval requirement that leaves it open",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const p=await browser.newPage({viewport:{width:390,height:844}});
    const click=(name:string)=>p.getByRole("button",{name,exact:true}).click();
    await p.goto(pair.url+"/#analyze");
    await click("Try a sample");
    const text=await p.getByLabel("Document text").inputValue();
    for(const complete of [true,false]){
      const quote=text.split("\n\n").find(line=>line.startsWith(complete?"With written approval":"Residents must"))!;
      expect(quote).toBeTruthy();
      const model:PolicyModel={facts:["You have written approval"],outcomes:[complete?"A third night is allowed":"A pet is allowed"],
        rules:(complete?[-1,1]:[-1]).map(n=>({kind:"rule",when:[n],then:n*2,quote,page:1})),
        given:[],ask:2,unresolved:[]};
      const receipt=await certify((await checkPolicy(model,join(pair.root,"builds",pair.version)))!);
      expect(receipt?.answer.verdict).toBe(complete?"conditional":"undetermined");
      const answer:DocumentAnswer={model,receipt:receipt!,task:"decision",usage:[],assumptions:[],uncited:[],
        explanation:{text:complete?"A third night requires prior approval.":"The handbook requires permission but does not say that permission is sufficient.",sources:[1]}};
      await p.route("**/api/analyze-document",route=>route.fulfill({json:answer}),{times:1});
      await click(complete?"Three nights":"Pet permission");
      await click("Analyze");
      await see(p.locator("[data-logic-verdict]")).toHaveText(complete?"It depends":"Not determined");
      await see(p.locator(".pa-citations blockquote")).toHaveText(quote);
      await see(p.getByRole("button",{name:"Ask another question"})).toBeInViewport();
      await p.locator(".reader-logic > summary").click();
      const reasoning=p.locator("[data-reasoning-chain]");
      await see(reasoning).toContainText(complete?/with.*approval.*without/is:/cannot.*settle|does not establish|both outcomes/i);
      await see(reasoning.locator('[data-kind="gap"]')).toHaveCount(complete?0:1);
      if(!complete)await see(reasoning).toContainText(/approval is required.*does not guarantee/i);
      await click("Ask another question");
    }
  }finally{await browser.close();await pair.stop();}
},45000);

test("one page accepts a question before upload, with a single verdict and a reversible Back flow",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const quote="Guests may not stay longer than three consecutive nights.";
    const question="Can my guest stay four nights in a row?";
    const model:PolicyModel={facts:["The stay is four nights"],outcomes:["The stay is allowed"],
      rules:[{kind:"rule",when:[1],then:-2,page:1,quote}],ask:2,given:[1],unresolved:[]};
    const receipt=await certify((await checkPolicy(model,join(pair.root,"builds",pair.version)))!);
    expect(receipt?.answer.verdict).toBe("no");
    for(const width of [390,1280]){
      const reason=(width===390?"No. ":"")+"The maximum stay is three nights. Four nights would exceed that limit.";
      const result:DocumentAnswer={model,receipt:receipt!,task:"decision",partial:true,
        explanation:{text:reason,sources:[1]},usage:[],assumptions:[],uncited:[]};
      const p=await browser.newPage({viewport:{width,height:width===390?844:720},reducedMotion:"reduce"});
      p.setDefaultTimeout(4000);
      const button=(name:string)=>p.getByRole("button",{name,exact:true});
      let requests=0;
      await p.route("**/api/analyze-document",async route=>{
        requests++;await route.fulfill({json:result});
      });
      await p.goto(pair.url+"/#analyze");
      const q=p.getByLabel("Your question");
      await see(button("Choose a file")).toBeVisible({timeout:2500});
      await see(button("Paste text")).toBeVisible();
      await see(q).toBeVisible();
      await see(button("Analyze")).toBeDisabled();
      await q.fill(question);
      await scan(p,"combined reader");await layout(p,"combined reader");
      const chooser=p.waitForEvent("filechooser");
      await button("Choose a file").press("Enter");
      await (await chooser).setFiles({name:"guest-rules.txt",mimeType:"text/plain",buffer:Buffer.from(quote)});
      await see(button("Analyze")).toBeEnabled();
      await see(q).toHaveValue(question);
      await button("Analyze").click();
      const verdict=p.locator("[data-logic-verdict]");
      await see(verdict).toHaveText("No");
      await see(p.locator(".pa-verdict")).not.toContainText("Yes");
      await see(p.locator(".reader-answer")).not.toContainText("No. No.");
      expect(await p.locator("[data-explanation]").innerText()).toBe(reason);
      await see(button("Back")).toBeInViewport();
      await see(p.getByText(/Partial reading/)).toBeInViewport();
      await see(button("Ask another question")).toBeInViewport({ratio:1});
      await see(p.locator(".pa-citations blockquote")).toContainText(quote);
      if(width===390)await see(p.locator(".pa-citations blockquote")).toBeHidden();
      else await see(p.locator(".pa-citations blockquote")).toBeVisible();
      await scan(p,"answer and source");await layout(p,"answer and source");
      const logic=p.locator(".reader-logic > summary");
      const chain=p.locator("[data-reasoning-chain]");
      await see(chain).toBeHidden();
      await logic.press("Enter");
      await see(chain).toBeVisible();
      await see(chain).not.toContainText(/Not true:|Step 1 of 1|Logic replay/);
      await see(chain).toContainText(/four nights/i);
      await see(chain).toContainText(/three consecutive nights|3 nights/i);
      await see(p.locator(".pa-proved")).toBeHidden();
      await layout(p,"expanded chain");await scan(p,"expanded chain");
      await button("Ask another question").click();
      await see(q).toBeFocused();await see(q).toHaveValue("");
      await see(p.locator("[data-pages]")).toContainText("guest-rules.txt");
      await button("Back").click();
      await see(verdict).toHaveText("No");
      await button("Back").click();
      await see(q).toHaveValue(question);
      await see(p.locator("[data-pages]")).toContainText("guest-rules.txt");
      await button("Remove").click();await see(q).toHaveValue(question);
      await see(button("Analyze")).toBeDisabled();
      expect(requests).toBe(1);
      await p.close();
    }
  }finally{await browser.close();await pair.stop();}
},65000);

test("topic switching, proof downloads, source context and cached rescans stay aligned",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const clauses=["Staff must display a badge when on duty.","Staff must hide a badge when undercover.","Visitors must sign the register."];
    const text=clauses.join("\n\n");
    const clause=(when:number[],then:number,i:number)=>({kind:"rule" as const,when,then,page:1,quote:clauses[i]});
    const models:PolicyModel[]=[
      {facts:["Staff member on duty","Undercover assignment"],outcomes:["Badge displayed"],
        rules:[clause([1],3,0),clause([2],-3,1)],ask:0,given:[],unresolved:[]},
      {facts:["Visitor"],outcomes:["Register signed"],rules:[clause([1],2,2)],ask:0,given:[],unresolved:[]}
    ];
    const docs:DocumentAnswer[]=[];
    for(const [i,model] of models.entries()){
      const receipt=await certify((await checkPolicy(model,join(pair.root,"builds",pair.version)))!);
      expect(receipt?.proof).toBeDefined();
      docs.push({task:"scan",topic:i?"Visitor register":"Identification badges",model,receipt:receipt!,
        explanation:{text:i?"Visitors sign the register.":"Staff on duty undercover cannot both display and hide the badge.",sources:i?[1]:[1,2]},
        partial:true,usage:[],assumptions:[i?"One visitor.":"One badge."],uncited:[]});
    }
    const p=await browser.newPage({viewport:{width:360,height:760}});
    p.setDefaultTimeout(5000);
    let posts=0,forge=false;
    const errors:string[]=[];
    p.on("pageerror",e=>errors.push(String(e)));
    await p.route("**/api/analyze-document",async route=>{
      posts++;
      const extra=structuredClone(docs[1]);
      if(forge)extra.receipt.proof!.sha256="0".repeat(64);
      await route.fulfill({json:{...docs[0],others:[extra]}});
    });
    await p.goto(pair.url+"/#analyze");
    const button=(name:string)=>p.getByRole("button",{name,exact:true});
    await p.getByLabel("Open policy file").setInputFiles({name:"rules.txt",mimeType:"text/plain",buffer:Buffer.from(text)});
    await button("Analyze").click();
    const verdict=p.locator("[data-logic-verdict]"),topics=p.getByRole("group",{name:"Checked topics"}).getByRole("button");
    await see(verdict).toHaveText("Conflict");
    await see(topics.first()).toHaveAttribute("aria-pressed","true");
    await see(p.getByText(/Partial reading/)).toBeVisible();
    await see(p.locator("[data-combination=conflict]")).toContainText("Undercover assignment");
    await scan(p,"narrow screen conflict");await layout(p,"narrow screen conflict");
    await topics.last().focus();await p.keyboard.press("Enter");
    await see(verdict).toHaveText("No conflict in the rules checked");
    await see(p.locator(".pa-citations blockquote")).toContainText(clauses[2]);
    await p.locator("[data-source-passages] > summary").click();
    await p.getByText("Scope and assumptions",{exact:true}).click();
    await see(p.locator(".pa-citations")).toContainText("One visitor.");
    const sourceLink=p.locator(".pa-citations").getByRole("button",{name:/View in document/}).first();
    await sourceLink.click();
    await see(p.getByRole("dialog").locator("mark")).toHaveText(clauses[2]);
    await p.getByRole("dialog").getByRole("button",{name:"Back",exact:true}).click();
    await see(sourceLink).toBeFocused();
    const code=p.locator(".pa-technical");
    await see(code).not.toHaveAttribute("open","");
    await code.locator(":scope > summary").click();
    await see(code).toContainText("Technical details");
    const download=p.waitForEvent("download");
    await button("Download Lean file").click();
    const file=join(pair.data,"second.lean");
    await (await download).saveAs(file);
    const report=execFileSync("lean",[file],{timeout:30000,encoding:"utf8",windowsHide:true});
    expect(report).toContain("DocumentProof.allCasesCovered");
    expect(report).not.toContain("DocumentProof.incompatibleDuties");
    await scan(p,"expanded proof");await layout(p,"expanded proof");
    await button("Back").click();
    await see(p.getByLabel("Your question")).toHaveValue("");
    await see(p.locator("[data-pages]")).toContainText("rules.txt");
    await button("Analyze").click();
    await see(verdict).toHaveText("Conflict");
    expect(posts).toBe(1);
    await button("Ask another question").click();
    forge=true;
    await button("Read again · API charges apply").click();
    await see(p.getByRole("alert")).toContainText("could not be verified");
    await see(button("Back")).toHaveCount(0);
    await see(verdict).toHaveCount(0);
    expect(posts).toBe(2);expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop();}
},75000);

test("cancelling pending analysis preserves the source and prevents stale responses and duplicate requests",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  let resume!:()=>void;
  const pending=new Promise<void>(resolve=>{resume=resolve;});
  try{
    const p=await browser.newPage();
    p.setDefaultTimeout(5000);
    const requests:unknown[]=[];
    await p.route("**/api/analyze-document",async route=>{
      requests.push(route.request().postDataJSON());
      const first=requests.length===1;
      if(first)await pending;
      await route.fulfill({status:422,json:first?{error:"Stale response"}:
        {error:"No applicable date.",evidence:[{page:1,quote:"Invented sentence."},{page:2,quote:"Other page."}]}}).catch(()=>{});
    });
    await p.goto(pair.url+"/#analyze");
    const text="Members can renew before the expiration date.";
    const button=(name:string)=>p.getByRole("button",{name,exact:true});
    const q=p.getByLabel("Your question");
    await button("Paste text").click();
    await p.getByLabel("Document text").fill(text);
    await q.fill("Can I renew today?");
    await q.press("Enter");
    await see(button("Cancel analysis")).toBeVisible();
    await see(button("Analyzing…")).toBeDisabled();
    await q.press("Enter");
    await see.poll(()=>requests.length).toBe(1);
    await button("Cancel analysis").click();
    await see(p.getByLabel("Document text")).toHaveValue(text);
    await see(q).toHaveValue("Can I renew today?");
    await q.fill("When can I renew?");
    await button("Analyze").click();
    await see(p.getByRole("alert")).toContainText("No applicable date.");
    resume();
    await see(p.getByRole("alert")).not.toContainText("Stale response");
    await see(p.getByRole("alert").locator("blockquote")).toHaveCount(0);
    await see(p.locator("[data-logic-verdict]")).toHaveCount(0);
    expect(requests).toHaveLength(2);
    await scan(p,"incomplete result");await layout(p,"incomplete result");
    await button("Clear").click();
    await see(q).toHaveValue("");
    await see(p.getByRole("alert")).toHaveCount(0);
  }finally{resume();await browser.close();await pair.stop();}
},45000);

test("a hypothetical single-choice limit stays separate from the actual verdict, passages and proof",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const lines=["On rejection enter code R.","On rejection enter code B."];
    const model:PolicyModel={facts:["Rejected"],outcomes:["Code R recorded","Code B recorded"],
      given:[],ask:0,unresolved:[],rules:lines.map((quote,i)=>({kind:"rule",when:[1],then:i+2,page:1,quote}))};
    const receipt=await certify((await checkPolicy(model,join(pair.root,"builds",pair.version)))!);
    expect(receipt?.answer.verdict).toBe("clear");
    const result:DocumentAnswer={task:"scan",model,receipt:receipt!,usage:[],assumptions:[],uncited:[],
      explanation:{text:"Both codes are required for a rejection.",sources:[1,2]}};
    const p=await browser.newPage({viewport:{width:375,height:760}});
    p.setDefaultTimeout(5000);
    await p.route("**/api/analyze-document",route=>route.fulfill({json:result}));
    await p.goto(pair.url+"/#analyze");
    await p.getByRole("button",{name:"Paste text"}).click();
    await p.getByLabel("Document text").fill(lines.join("\n"));
    await p.getByRole("button",{name:"Analyze",exact:true}).click();
    await see(p.locator("[data-logic-verdict]")).toHaveText("No conflict in the rules checked");
    await see(p.locator(".pa-verdict [data-assumes-both]")).toContainText("only one");
    await see(p.locator("[data-joint-choice]")).toContainText("hypothetical");
    await see(p.locator(".pa-citations blockquote")).toHaveCount(2);
    await p.locator(".reader-logic > summary").click();
    await see(p.locator("[data-proof=ifExclusive1And2]")).toBeHidden();
    await p.locator(".pa-technical > summary").click();
    await see(p.locator("[data-proof=ifExclusive1And2]")).toBeVisible();
    await scan(p,"hypothetical limit");await layout(p,"hypothetical limit");
  }finally{await browser.close();await pair.stop();}
},45000);
