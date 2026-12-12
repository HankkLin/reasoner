import { afterAll, beforeAll, expect, test } from "vitest";
import { parseRule } from "../server/language.ts";
import { analyzeMembership } from "../server/membership.ts";
import { example } from "./member-cases.ts";
import { openBrowser, testPreview } from "./support.ts";
import { expect as see, type Browser, type Page } from "@playwright/test";
import { analyzeGallery } from "../server/gallery.ts";
import { trackErrors } from "./journey.ts";
import { layout } from "./accessibility.ts";

let browser:Browser;
let pair:Awaited<ReturnType<typeof testPreview>>;
beforeAll(async()=>{
  pair=await testPreview();
  browser=await openBrowser();
});
afterAll(async()=>{ await browser?.close(); await pair?.stop(); });

async function session(check:(page:Page,click:(name:string)=>Promise<void>)=>Promise<void>) {
  const page=await browser.newPage();
  page.setDefaultTimeout(4500);
  const errors=trackErrors(page);
  try {
    await page.goto(pair.url);
    expect(await page.evaluate(()=>localStorage.length+sessionStorage.length)).toBe(0);
    await check(page,name=>page.getByRole("button",{name,exact:true}).click());
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}

test.each([
  "When Atlas expires, remove only @ grants.",
  "When Atlas expires, remove @-only perks.",
  "At Atlas expiry, remove @ benefits.",
  "When its membership expires, remove all benefits.",
  "When any subscription expires, remove all benefits.",
  "If either plan ends, remove all its benefits.",
  "When every plan ends, remove all benefits."
])("unresolved plan references cannot imply a machine-checked rule: %s", async proposal=>{
  const parsed=parseRule({domain:"membership",text:proposal});
  expect(parsed.supported).toBe(false);
  const data=example("Archive",parsed.values.target ?? "Atlas");
  expect(await analyzeMembership({...data,proposal},".")).toMatchObject({verdict:"Unknown",proof:null,frames:[]});
});

test("two text encodings of the same benefit have the same entitlement and spelling in a replay",async()=>{
  const item=example("Lifetime","Atlas","Café","Office hours");
  item.facts.products[1].benefits[0]="Cafe\u0301";
  const original=await analyzeMembership(item,".");
  expect(original.verdict).toBe("Conflict");
  expect(original.frames.at(-1)?.lost).toEqual(["Café"]);
  item.facts.products[1].benefits.push("Café");
  expect((await analyzeMembership(item,".")).verdict).toBe("Unknown");
});

test("a visually hidden character or drift in capitalization cannot silently remove overlap",async()=>{
  for(const alias of ["Caf\u200bé","CAFÉ","Caf\u202Eé","Caf\u2066é"]) {
    const item=example("Lifetime","Atlas","Café","Office hours");
    item.facts.products[1].benefits[0]=alias;
    expect(await analyzeMembership(item,".")).toMatchObject({verdict:"Unknown",proof:null});
  }
});

test("typed Unicode benefits survive confirmation, the check and repair without a false negative",async()=>{
  await session(async(page,click)=>{
    const field = (name:string)=>page.getByRole("textbox",{name,exact:true});
    await field("Proposed rule").fill("When Atlas expires, remove only @ grants.");
    await click("Review rule");
    await see(page.getByRole("alert")).toContainText("@ grants");
    await see(page.getByRole("button",{name:"Confirm and replay"})).toBeDisabled();
    await click("Revise proposal");
    await field("Proposed rule").fill("When Atlas expires, remove all Atlas benefits. Keep lifetime access.");
    await click("Review rule");
    await field("Lifetime grants").fill("Café, Workbook");
    await field("Atlas grants").fill("Caf\u200bé, Office hours");
    await see(page.getByRole("button",{name:"Confirm and replay"})).toBeDisabled();
    await field("Atlas grants").fill("Cafe\u0301, Office hours");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Atlas expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await see(page.locator('[data-grant="Lifetime → Café"]')).toHaveAttribute("data-state","lost");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await see(page.locator('[data-grant="Lifetime → Café"]')).toHaveAttribute("data-state","active");
    await see(page.locator("[data-summary]")).toContainText("Office hours ends");
  });
});

test("editing a proposal keeps same-plan inputs for confirmation but discards the old decision",async()=>{
  await session(async(page,click)=>{
    const field = (name:string)=>page.getByRole("textbox",{name,exact:true});
    const check = async (name:string,value:string)=>see(field(name)).toHaveValue(value,{timeout:1300});
    await field("Proposed rule").fill("When Atlas expires, remove all Atlas benefits.");
    await click("Review rule");
    await field("Lifetime grants").fill("Bolt guide, Patterns");
    await field("Atlas grants").fill("Patterns, Office hours");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Atlas expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await click("Edit rule");
    await field("Proposed rule").fill("After Atlas expires, revoke only the grants from Atlas.");
    await click("Review rule");
    await check("Lifetime grants","Bolt guide, Patterns");
    await check("Atlas grants","Patterns, Office hours");
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await click("Confirm and replay");
    await page.getByRole("button",{name:/Atlas expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await see(page.locator("[data-summary]")).toContainText("Bolt guide");
    await click("Edit rule");
    await field("Proposed rule").fill("When Zircon expires, revoke all Zircon benefits.");
    await click("Review rule");
    await check("Zircon grants","Course, Chat");
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await see(page.locator(".confirm")).toContainText("sample benefits");
    await field("Zircon grants").fill("Training, Coaching");
    await click("Edit rule");
    await click("Reset");
    await click("Review rule");
    await check("Pro grants","Course, Chat");
    await check("Lifetime grants","Course");
  });
});

test("browsing examples and going back keeps an in-progress edit and a confirmed timeline in this tab",async()=>{
  await session(async(page,click)=>{
    const field = (name:string)=>page.getByRole("textbox",{name,exact:true});
    await field("Proposed rule").fill("After Beacon ends, revoke its perks.");
    await click("Review rule");
    await field("Beacon grants").fill("Course, Lab");
    await click("Examples");
    await click("Back");
    await see(field("Beacon grants")).toHaveValue("Course, Lab",{timeout:1200});
    await click("Confirm and replay");
    await click("Next step");
    await click("Examples");
    await click("Back");
    await see(page.locator("[aria-current=step]")).toContainText("Buy Beacon");
    await see(page.locator("[data-from]")).toHaveCount(2);
    await click("Examples");
    await page.getByRole("button",{name:/Shared payment/}).click();
    await page.getByLabel("Bill total (USD)").fill("83.24");
    await click("Examples");
    await click("Back");
    await see(page.getByLabel("Bill total (USD)")).toHaveValue("83.24");
    await see(page.locator("[data-verdict]")).toHaveCount(0);
  });
});

test("the review action stays in sight at intermediate laptop and phone heights",async()=>{
  await session(async(page)=>{
    for (const [width,height] of [[1440,815],[1536,864],[1100,768],[1024,768],[375,740],[360,740]]) {
      await page.setViewportSize({width,height});
      const bounds=await page.getByRole("button",{name:"Review rule"}).boundingBox();
      expect.soft(bounds!.y + bounds!.height,width+" × "+height).toBeLessThanOrEqual(height);
    }
  });
});

test("320px wrapping keeps ordinary benefit names legible beside long product names",async()=>{
  await session(async(page,click)=>{
    const plan="CommunitySupporterMembershipBonus";
    const shared="D".repeat(64);
    await page.setViewportSize({width:320,height:640});
    await page.getByLabel("Proposed rule").fill("When "+plan+" expires, revoke all benefits.");
    await click("Review rule");
    await page.getByRole("textbox",{name:"Lifetime grants"}).fill(shared);
    await page.getByRole("textbox",{name:plan+" grants"}).fill(shared+", PDFs");
    await click("Confirm and replay");
    await page.getByRole("button",{name:/expires/}).click();
    await layout(page,"long labels at 320");
    const rows=await page.locator(".grant-name").evaluateAll(items=>items.map(item=>{
      const range=document.createRange();
      range.selectNodeContents(item.firstChild!);
      return {lines:range.getClientRects().length, benefit:item.querySelector("strong")!.offsetHeight};
    }));
    expect(rows[0].lines).toBe(1);
    expect(rows[2].benefit).toBeLessThan(26);
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await layout(page,"long labels after repair");
  });
});

test("5,000 new cases match independent arithmetic, assignment and calendar checks and every suggested repair works",()=>{
  let seed=69875;
  const next=(n:number)=>{
    seed=(Math.imul(1103515245,seed)+12345)>>>0;
    return Math.floor(seed/4294967296*n);
  };
  let repaired=0, accepted=0;
  const check=(domain:string, facts:object, rules:object, feasible:boolean)=>{
    const result=analyzeGallery({domain,facts,rules,confirmed:true,assumptions:["local-illustration"],provenance:{source:"local"}});
    if ((feasible ? "Possible" : "Conflict")!==result.verdict) throw Error(JSON.stringify({domain,facts,rules,feasible,result}));
    if (!feasible) {
      if (!result.repair || analyzeGallery(result.repair.input).verdict!=="Possible") throw Error("Ineffective repair "+JSON.stringify(result));
      repaired++;
    } else {
      if (result.repair) throw Error("Unnecessary repair");
      accepted++;
    }
    return result.witness;
  };
  const advance=(from:Date,n:number)=>{
    const date=new Date(from);
    date.setUTCDate(date.getUTCDate()+n);
    return date;
  };
  const iso=(date:Date)=>date.toISOString().slice(0,10);
  for(let i=0;i<1000;i++){
    const people=1+next(100), capCents=next(20000), totalCents=1+next(1_000_000);
    const due=BigInt(totalCents)/BigInt(people);
    const even=due*BigInt(people)===BigInt(totalCents);
    const split=check("bilt",{totalCents,people},{capCents},even && due<=BigInt(capCents));
    if (split.shareCents!==(even ? Number(due) : null)) throw Error("Unequal split");

    const priceCents=1+next(99_999_999),discount=next(101),preserve=next(2)===0;
    const scaled=BigInt(priceCents)*BigInt(100-discount);
    const charge=Number(scaled/100n+(scaled%100n>=50n?1n:0n));
    const renewal=check("netlify",{priceCents,discount},{preserve},preserve || charge===priceCents);
    if (renewal.promisedCents!==charge || renewal.renewalCents!==(preserve ? charge : priceCents)) throw Error("Rounding error");

    const students=1+next(80),slots=next(100);
    const paired=check("peri",{students},{slots},students<=slots).assignments as number[][];
    const peopleLeft=new Set(Array.from({length:students},(_,j)=>j+1));
    const empty=new Set(Array.from({length:slots},(_,j)=>j+1));
    for (const [student,slot] of paired) if(!empty.delete(slot)||!peopleLeft.delete(student)) throw Error("Repeated seat");
    if(empty.size && peopleLeft.size) throw Error("Unused seat");

    const month=(n:number)=>iso(new Date(Date.UTC(2019,n,1))).slice(0,7);
    const first=next(100), last=first+next(50), degree=next(150);
    const window=check("string",{degree:month(degree)},{first:month(first),last:month(last)},degree>=first && degree<=last);
    if(window.offsetMonths!==degree-Math.min(last,Math.max(first,degree))) throw Error("Wrong month offset");

    const purchased=new Date(Date.UTC(2020+next(15),next(12),1+next(31)));
    const delay=next(40),delivered=advance(purchased,delay),days=next(366),basis=next(2)?"purchase":"delivery";
    let firstMismatch:string|null=null;
    for(let j=0;j<=days;j++) {
      if((basis==="purchase" ? j+delay : j)>days) {firstMismatch=iso(advance(delivered,j));break;}
    }
    const refund=check("vert",{purchase:iso(purchased),delivery:iso(delivered)},{days,basis},!firstMismatch);
    if(refund.example!==firstMismatch) throw Error("Wrong first disputed day");
  }
  expect(repaired+accepted).toBe(5000);
  console.log("Independent gallery oracle",{repaired,accepted});
});
