import { test,expect } from "vitest";
import { expect as see } from "@playwright/test";
import { testPreview,openBrowser } from "./support.ts";
import { trackErrors } from "./journey.ts";
import { layout,scan } from "./accessibility.ts";

test("a plausible schedule for a different plan, a forged status or an invalid witness never reaches the student",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(4000);
    const errors=trackErrors(page);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    let mode="stale";
    await page.route("**/api/analyze",async r=>{
      const plan=r.request().postDataJSON();
      if(mode==="stale")plan.facts.courses[0].completed=true;
      const response=await r.fetch({postData:plan});
      const data=await response.json();
      if(mode==="stale")expect(data.earliest).toBe(0);
      if(mode==="status")data.verdict="Verified";
      if(mode==="name")data.explanation="Another student";
      if(mode==="order")data.schedule=[["capstone"],[],["foundations"],[],[],[]];
      if(mode==="missing")delete data.earliest;
      await r.fulfill({response,contentType:"application/json",body:JSON.stringify(mode==="empty"?null:data)});
    });
    await page.goto(pair.url);
    await click("Examples");
    await page.getByRole("button",{name:/Graduation plan/}).click();
    const blocked=async()=>{
      await see(page.getByRole("alert")).toContainText("match",{timeout:1600});
      await see(page.locator("[data-earliest],[data-verdict]")).toHaveCount(0);
      await see(page.locator("main")).not.toContainText("Another student");
    };
    await blocked();
    await scan(page,"wrong schedule");
    await layout(page,"wrong schedule");
    for(mode of ["status","name","order","missing","empty"]){
      await click("Try again");
      await blocked();
    }
    mode="valid";
    await click("Try again");
    await see(page.locator("[data-earliest]")).toHaveText("Spring 2028");
    await page.getByLabel("Foundations complete").check();
    await see(page.locator("[data-earliest]")).toHaveText("Spring 2027");
    await click("Undo");
    await see(page.locator("[data-earliest]")).toHaveText("Spring 2028");
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("all five illustrations check numbers, supporting facts, labels and the proposed change before use",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage();
    page.setDefaultTimeout(4000);
    const errors=trackErrors(page);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    let mode="valid";
    await page.route("**/api/analyze",async r=>{
      const response=await r.fetch();
      const data=await response.json();
      if(mode==="repair")data.repair.input.rules={};
      if(mode==="label")data.repair.label="Test another account";
      if(mode==="metrics")data.metrics[0][1]="0";
      if(mode==="facts")data.witness={};
      if(mode==="status")data.verdict="Possible";
      if(mode==="empty")data.witness=null;
      if(mode==="order")data.repair.input=Object.fromEntries(Object.entries(data.repair.input).reverse());
      await r.fulfill({response,json:data});
    });
    await page.goto(pair.url);
    for(const [example,repair] of [["Internship eligibility","Try December 2027"],["Shared payment","Raise cap to $66.00"],
      ["Student placements","Add 2 slots"],["Plan renewal","Keep the 20% discount"],["Refund window","Count from delivery"]]){
      mode="repair";
      await click("Examples");
      await page.getByRole("button",{name:new RegExp(example)}).click();
      const blocked=async()=>{
        await see(page.getByRole("alert")).toContainText("match",{timeout:1300});
        await see(page.locator("[data-verdict],[data-result]")).toHaveCount(0);
        await see(page.getByRole("button",{name:repair})).toHaveCount(0);
        await see(page.locator("main")).not.toContainText("Test another account");
      };
      await blocked();
      for(mode of ["facts","status","label","metrics","empty"]){
        await click("Try again");
        await blocked();
      }
      mode="order";
      await click("Try again");
      await see(page.locator("[data-verdict]")).toHaveText("Conflict");
      mode="valid";
      await click(repair);
      await see(page.locator("[data-verdict]")).toHaveText("Possible");
    }
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("a matching text echo cannot excuse an altered action, question, clause or grant list",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage();
    page.setDefaultTimeout(4500);
    const errors=trackErrors(page);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const rule="Lifetime grants: Studio. Gold grants: Studio, Forum. When Gold expires, remove all Gold benefits. Will Studio stay when Gold expires?";
    const seen:string[]=[];
    let mode="valid";
    await page.route("**/api/parse",async r=>{
      const response=await r.fetch();
      const data=await response.json();
      expect(data.text).toBe(rule);
      seen.push(mode);
      if(mode==="action")data.values.expiry="membership-only-v1";
      if(mode==="values")data.mappings.lifetime=["Music"];
      if(mode==="question")data.question.benefit="Forum";
      if(mode==="clauses")data.clauses[0].meaning="Independent access is never allowed.";
      if(mode==="issue")data.issues=["Another rule"];
      if(mode==="shape")data.values=null;
      await r.fulfill({response,json:data});
    });
    await page.goto(pair.url);
    await page.getByLabel("Proposed rule").fill(rule);
    for(mode of ["action","values","question","clauses","issue","shape"]){
      await button("Review rule").click();
      await see(page.getByRole("alert")).toContainText("current proposal",{timeout:1400});
      await see(button("Confirm and replay")).toBeDisabled();
      await see(button("How this was read")).toHaveCount(0);
      await button("Edit rule").click();
      await see(page.getByLabel("Proposed rule")).toHaveValue(rule);
    }
    mode="valid";
    await button("Review rule").click();
    await see(page.getByLabel("Benefit to check")).toHaveValue("Studio");
    await see(page.getByLabel("At expiry")).toHaveValue("associated");
    await see(button("Confirm and replay")).toBeEnabled();
    expect(seen.length).toBe(7);
    expect(errors).toEqual([]);
  } finally {await browser.close();await pair.stop()}
});

test("the browser can check all three result formats without dynamic code generation",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try {
    const page=await browser.newPage();
    page.setDefaultTimeout(4600);
    const errors=trackErrors(page);
    const violations:string[]=[];
    await page.exposeFunction("recordPolicyError",(rule:string)=>violations.push(rule));
    await page.addInitScript(()=>document.addEventListener("securitypolicyviolation",e=>{
      void (window as unknown as {recordPolicyError:(rule:string)=>void}).recordPolicyError(e.violatedDirective);
    }));
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const response=await page.goto(pair.url);
    expect(response?.headers()["content-security-policy"]).toContain("default-src 'self'");
    expect(response?.headers()["content-security-policy"]).not.toContain("unsafe-eval");
    await button("Review rule").click();
    await see(button("Confirm and replay")).toBeEnabled();
    await button("Examples").click();
    await page.getByRole("button",{name:/Graduation plan/}).click();
    await see(page.locator("[data-earliest]")).toHaveText("Spring 2028");
    await button("Examples").click();
    await page.getByRole("button",{name:/Shared payment/}).click();
    await see(page.locator("[data-result]")).toHaveText("$66.00 each");
    expect(violations).toEqual([]);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
});

test("an interrupted check retains changed facts and keyboard retry returns to an actual outcome",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:360,height:740}});
    page.setDefaultTimeout(4000);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    let fail=false;
    await page.route("**/api/analyze",r=>fail?r.fulfill({status:200,json:{}}):r.continue());
    await page.goto(pair.url);
    for(const scenario of ["Graduation plan","Shared payment"]){
      await button("Examples").click();
      await page.getByRole("button",{name:new RegExp(scenario)}).click();
      await see(page.locator("[data-verdict]")).toHaveText("Conflict");
      fail=true;
      if(scenario==="Graduation plan")await page.getByLabel("Foundations complete").check();
      else {
        await page.getByLabel("Bill total (USD)").fill("120");
        await button("Recalculate").click();
      }
      await see(page.getByRole("alert")).toContainText("match");
      await see(page.getByRole("heading",{name:"Check interrupted"})).toBeVisible({timeout:600});
      await see(page.locator("[data-verdict]")).toHaveCount(0);
      fail=false;
      await button("Try again").press("Enter");
      const result=page.locator("[data-verdict]");
      await see(result).toHaveText("Possible");
      await see(page.locator("[data-answer]")).toBeFocused();
      if(scenario==="Graduation plan")await see(page.getByLabel("Foundations complete")).toBeChecked();
      else await see(page.getByLabel("Bill total (USD)")).toHaveValue("120.00");
      await button("Undo").click();
      await see(result).toHaveText("Conflict");
    }
  } finally{await browser.close();await pair.stop()}
});
