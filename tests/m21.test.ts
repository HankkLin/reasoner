import {beforeAll,expect,test} from "vitest";
import {join,resolve} from "node:path";
import {randomUUID} from "node:crypto";
import {compileReason} from "../scripts/reason.ts";
import {checkPolicy} from "../server/reason.ts";
import {matchesReceipt} from "../server/shared/evidence.ts";
import {type PolicyModel} from "../server/shared/policy.ts";
import {policyExamples} from "../client/policyExamples.ts";
import {openBrowser,testPreview} from "./support.ts";
import {expect as see} from "@playwright/test";
import {layout,scan} from "./accessibility.ts";
import {reasoning} from "../client/reasoning.ts";

const release=process.env.CANDIDATE_ROOT&&process.env.CANDIDATE_ID?
  join(process.env.CANDIDATE_ROOT,"builds",process.env.CANDIDATE_ID):resolve(".preview","reason",randomUUID());
beforeAll(async()=>{if(!process.env.CANDIDATE_ID)await compileReason(release)},90000);

const plan=policyExamples.plan.model;
const drop=(target:number)=>({...plan,rules:plan.rules.filter(r=>r.then!==target)});
const additional=(when:number[],then:number)=>({when,then,quote:"A separate clause.",page:1,kind:"rule" as const});
async function verify(m:PolicyModel) {
  const receipt=await checkPolicy(m,release);
  expect(receipt).toBeTruthy();
  expect(await matchesReceipt(m,receipt!)).toBe(true);
  return receipt!;
}

test("a switch is not the same as cancellation and registration does not carry across time by default",async()=>{
  const receipt=await verify(plan);
  expect(receipt.answer).toMatchObject({verdict:"yes",steps:[2,3,4,1,5],forYes:[],forNo:[]});
  const missingStart=drop(4),missingRegistration=drop(5);
  expect((await verify(missingStart)).answer).toMatchObject({verdict:"undetermined",forYes:[4,5,6],forNo:[]});
  const broken=await verify(missingRegistration);
  expect(broken.answer).toMatchObject({verdict:"undetermined",forYes:[5,6],forNo:[]});
  expect((await verify({...missingRegistration,ask:3})).answer.verdict).toBe("yes");
  expect((await verify({...missingRegistration,ask:5})).answer.verdict).toBe("undetermined");
  expect((await verify({...missingRegistration,ask:6})).answer.verdict).toBe("undetermined");
  expect(await matchesReceipt(missingRegistration,{...broken,answer:{...broken.answer,forYes:[3]}})).toBe(false);
  expect((await verify({...plan,rules:[...plan.rules].reverse()})).answer.verdict).toBe("yes");
});

test("a separate grant works despite a missing link, but a simultaneous exclusion is a conflict",async()=>{
  const incomplete=drop(5);
  const grant=additional([2],7),exclusion=additional([2],-7);
  expect((await verify({...incomplete,rules:[...incomplete.rules,grant]})).answer).toMatchObject({verdict:"yes",steps:[5]});
  expect((await verify({...incomplete,rules:[...incomplete.rules,exclusion]})).answer).toMatchObject({verdict:"no",steps:[5]});
  expect((await verify({...incomplete,rules:[...incomplete.rules,grant,exclusion]})).answer)
    .toMatchObject({verdict:"conflict",core:[5,6]});
  const excepted={...plan,rules:[...plan.rules.slice(0,4),additional([6,-2],7),exclusion]};
  expect((await verify(excepted)).answer.verdict).toBe("no");
});

test("only possible and sufficient missing conditions count, including negative questions",async()=>{
  const renewal:PolicyModel={facts:["The item is on hold","The branch is open","A transfer is pending"],
    outcomes:["Renewal is allowed"],given:[],rules:[additional([1],-4),additional([-1],4),
      {...additional([3],-3),kind:"scope"}],ask:4,unresolved:[]};
  expect((await verify(renewal)).answer).toMatchObject({verdict:"conditional",forYes:[-1],forNo:[1]});
  expect((await verify({...renewal,ask:-4})).answer).toMatchObject({verdict:"conditional",forYes:[1],forNo:[-1]});
  const silence={...renewal,rules:[renewal.rules[0]]};
  expect((await verify(silence)).answer).toMatchObject({verdict:"undetermined",forYes:[],forNo:[1]});
});

test("a proof by cases keeps opposite premises separate and respects a negative question",async()=>{
  const model:PolicyModel={facts:["The branch is open"],outcomes:["Renewal is allowed"],given:[],
    rules:[additional([1],2),additional([-1],2)],ask:-2,unresolved:[]};
  const receipt=await verify(model);
  expect(receipt.answer).toMatchObject({verdict:"no",steps:[]});
  const chain=reasoning(model,receipt);
  expect(chain.steps.map(s=>s.kind)).toEqual(["case","case"]);
  expect(chain.steps.map(s=>s.body).join(" ")).toMatch(/branch is open.*branch is not open/i);
  expect(chain.conclusion).toContain("Renewal is allowed");
});

test("a conditional answer cites the rules that exclude the opposite even if their premises are false in the example",async()=>{
  const model:PolicyModel={facts:["The branch is open"],outcomes:["Renewal is allowed","Reading is allowed"],given:[],
    rules:[additional([-2],-1),additional([-1],-2),additional([1],3)],ask:2,unresolved:[]};
  const receipt=await verify(model);
  expect(receipt.answer.verdict).toBe("conditional");
  const chain=reasoning(model,receipt);
  expect(chain.steps.map(s=>s.ids)).toEqual([[1],[2]]);
});

test("the whole argument is readable at once and a missing after-state breaks the chain",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const p=await browser.newPage({viewport:{width:390,height:844}});
    p.setDefaultTimeout(4000);
    const click=(name:string)=>p.getByRole("button",{name,exact:true}).click();
    await p.goto(pair.url+"/#analyze/plan");
    await click("Confirm and check");
    const chain=p.locator("ol[data-reasoning-chain]");
    await see(chain).toBeVisible();
    await see(chain).toContainText(/Pro.*Plus.*Pro ends.*registration.*user.*Chat/is);
    await see(chain.locator("[data-reasoning-step]")).toHaveCount(5);
    await see(chain.locator("[data-step-citation]")).toHaveText(["§8","§5","§3","§11"]);
    await see(p.locator(".pa-replay, [data-logic-list]")).toHaveCount(0);
    const citation=chain.locator('[data-step-citation="4"]');
    await see(citation.locator("..").locator("..")).toContainText(/registration.*Pro ends|Pro ends.*registration/i);
    await citation.press("Enter");
    await see(p.getByRole("dialog")).toContainText("Ending Pro leaves");
    await p.keyboard.press("Escape");
    await see(citation).toBeFocused();
    await layout(p,"complete chain");await scan(p,"complete chain");
    await click("Remove §5");
    await see(p.locator("[data-logic-verdict]")).toHaveText("Not determined");
    await see(chain.locator('[data-kind="gap"]')).toContainText(/registration/i);
    await see(chain.locator('[data-kind="gap"]')).not.toContainText("is false");
    await see(chain.locator('[data-changed]').first()).toBeVisible();
    await see(chain).not.toContainText("§5");
    await see(p.locator("[data-observations]")).toContainText(/registration stays active/i);
    await see(p.locator("[data-observations]")).not.toContainText("Registration starts active");
    await click("Undo change");
    await see(p.locator("[data-observations]")).toHaveCount(0);
    await see(chain.locator("[data-changed]")).toHaveCount(0);
    await see(citation).toHaveText("§5");
    await see(p.locator("[data-logic-verdict]")).toHaveText("Yes");
  }finally{await browser.close();await pair.stop()}
},60000);
