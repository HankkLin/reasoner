import { expect, test, vi } from "vitest";
import { expect as see } from "@playwright/test";
import { join } from "node:path";
import { writeFile } from "node:fs/promises";
import { openBrowser, testPreview } from "./support.ts";
import { trackErrors, creatorJourney } from "./journey.ts";
import { broad } from "./language-cases.ts";
import { apiVersion } from "../server/whop.ts";

const outages = {
  offline: "unavailable",
  timeout: "too long",
  unavailable: "unavailable",
  limited: "limiting requests",
  invalid: "incomplete"
};
const schedule = ["offline","limited","unavailable","invalid","timeout","offline","invalid","unavailable","limited","offline"] as const;
const sizes=[[1280,720],[1440,900],[390,844],[1366,768],[1024,768]];

// Simulate the upstream service at the HTTP boundary. The browser, preview
// router, read-only adapter and timeouts all run on the production code path.
async function unavailable(kind:keyof typeof outages,signal?:AbortSignal|null) {
  if (kind==="offline") throw Error("Synthetic network disconnection");
  if (kind==="timeout") return new Promise<Response>((_,reject)=>{
    if (!signal || signal.aborted) reject(Error("No live deadline"));
    else signal.addEventListener("abort",()=>reject(signal.reason),{once:true});
  });
  if (kind==="invalid") return Response.json({data:[{}]});
  return new Response(null,{status:kind==="limited"?429:503});
}

test("ten consecutive fresh creator and graduation journeys recover offline without errors or upstream writes",async()=>{
  const pair=await testPreview();
  const browser=await openBrowser();
  const passthrough=globalThis.fetch;
  const completed=[];
  const log=join(pair.data,"rehearsal.json");
  let outbound=0,reads=0;
  let fault:keyof typeof outages="offline";
  vi.stubGlobal("fetch", async(raw:RequestInfo|URL,opts:RequestInit={})=>{
    const url = new URL(raw instanceof Request ? raw.url : raw);
    if (url.origin===pair.api || url.origin===pair.url) return passthrough(raw,opts);
    const headers=new Headers(opts.headers);
    if (url.origin!=="https://api.whop.com" || url.pathname!=="/api/v1/products" || opts.method!=="GET" ||
      headers.has("authorization") || headers.get("Api-Version-Date")!==apiVersion) {
      outbound++;
      throw Error("Blocked unexpected upstream request");
    }
    if (++reads===1) return unavailable(fault,opts.signal);
    return Response.json({data:[{
      id:"synthetic",title:"Practice library",default_variant:{billing_type:"renewal"},
      experiences:[{name:"Course"},{name:"Chat"}]
    }],page_info:{has_next_page:false}}, {headers:{"Api-Version-Date":apiVersion}});
  });

  try {
    for (const [i,kind] of schedule.entries()) {
      fault=kind;
      reads=0;
      const [width,height]=sizes[i%sizes.length];
      const page=await browser.newPage({viewport:{width,height},reducedMotion:i%2?"reduce":"no-preference"});
      const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
      const errors=trackErrors(page);
      const started=performance.now();
      let recoveryMs=0, analysisMs=0, proofMs=0, creatorMs=0;
      await page.route("**/*",async route=>{
        const request=route.request();
        const url=new URL(request.url());
        if (url.origin!==pair.url || !["GET","POST"].includes(request.method()) ||
          (request.method()==="POST" && !/\/api\/(parse|analyze|repair)$/.test(url.pathname))) {
          errors.push("Unexpected browser request");
          return route.abort();
        }
        return route.continue();
      });
      page.on("response",r=>{if (r.status()>=400) errors.push("Unexpected local status "+r.status());});
      try {
        creatorMs=await creatorJourney(page,pair.url,{
          typed:broad[i],delay:1,
          beforeConfirm:async()=>{
            const t0=performance.now();
            await click("Browse Whop");
            const modal=page.getByRole("dialog");
            await see(modal).toContainText(outages[kind],{timeout:4800});
            if(i%2===0) {
              await click("Continue locally");
              await see(page.getByRole("textbox",{name:"Pro grants"})).toHaveValue("Course, Chat");
              await click("Browse Whop");
            } else await click("Try again");
            await see(modal).toContainText("Practice library");
            if (i%2) await click("Use for Pro");
            else await page.keyboard.press("Escape");
            await see(modal).toHaveCount(0);
            recoveryMs=Math.round(performance.now()-t0);
          }
        });
        expect(reads,"outage and recovery must both pass through the adapter").toBe(2);
        expect(recoveryMs).toBeGreaterThan(0);
        expect(recoveryMs).toBeLessThan(5000);
        expect(creatorMs).toBeLessThan(90_000);
        await click("Examples");
        await page.getByRole("button",{name:/Graduation plan/}).click();
        const finish=page.locator("[data-earliest]");
        await see(finish).toHaveText("Spring 2028");
        await see(page.locator("[data-blocker]")).toContainText("Fall 2027");
        await page.getByLabel("Foundations complete").check();
        await see(finish).toHaveText("Spring 2027");
        await see(page.locator("[data-verdict]")).toHaveText("Possible");
        await click("Undo");
        await see(finish).toHaveText("Spring 2028");
        const timing = await page.evaluate(()=>{
          const records=performance.getEntriesByType("resource");
          const times=(path:string)=>records.filter(r=>r.name.endsWith("/api/"+path)).map(r=>Math.ceil(r.duration));
          return {analysis:times("analyze"),proof:times("repair")};
        });
        expect(timing.analysis.length).toBeGreaterThanOrEqual(4);
        expect(timing.proof).toHaveLength(1);
        analysisMs=Math.max(...timing.analysis);
        proofMs=timing.proof[0];
        if (analysisMs>=500 || proofMs>=2000) console.log("Slow local request",i+1,timing);
        expect(analysisMs).toBeGreaterThanOrEqual(0);
        expect(analysisMs).toBeLessThan(500);
        expect(proofMs).toBeGreaterThanOrEqual(0);
        expect(proofMs).toBeLessThan(2000);
        expect(errors).toEqual([]);
        expect(outbound).toBe(0);
        const row={run:i+1,width,kind,recoveryMs,analysisMs,proofMs,creatorMs,totalMs:Math.round(performance.now()-started),
          consoleErrors:errors.length,failedAssertions:0};
        completed.push(row);
        console.log("Rehearsal",JSON.stringify(row));
      } catch (failure) {
        await writeFile(log,JSON.stringify({completed,failedRun:i+1,kind,recoveryMs,creatorMs,analysisMs,proofMs,
          streak:0,consoleErrors:errors.length,failedChecks:1}));
        throw failure;
      } finally {await page.close();}
    }
    expect(completed).toHaveLength(10);
    await writeFile(log,JSON.stringify({version:pair.version,completed,streak:completed.length},null,2));
  } finally {
    vi.unstubAllGlobals();
    await browser.close();
    await pair.stop();
  }
},210_000);
