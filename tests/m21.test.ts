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

test("the replay identifies preceding steps and the missing after-state without silently carrying it forward",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const p=await browser.newPage({viewport:{width:390,height:844}});
    p.setDefaultTimeout(4000);
    const click=(name:string)=>p.getByRole("button",{name,exact:true}).click();
    await p.goto(pair.url+"/#analyze/plan");
    await click("Confirm and check");
    const chain=p.locator("[data-logic-list] button");
    await chain.nth(2).click();
    await see(p.locator("[data-logic-quote]")).toContainText("§5");
    await see(p.locator("[data-dependencies]")).toContainText("Step 1");
    await see(p.locator("[data-dependencies]")).toContainText("Step 2");
    await click("Step 1 · Registration starts active");
    await see(p.locator("[data-logic-quote]")).toContainText("§8");
    await see(p.locator("[data-dependencies]")).toContainText("Starting fact");
    await click("Remove §5");
    await see(p.locator("[data-observations]")).toContainText("Registration stays active");
    await see(p.locator("[data-observations]")).not.toContainText("Registration starts active");
    await click("Undo change");
    await see(p.locator("[data-observations]")).toHaveCount(0);
    await see(p.locator("[data-logic-verdict]")).toHaveText("Yes");
  }finally{await browser.close();await pair.stop()}
},60000);
