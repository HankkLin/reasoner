import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { expect as see } from "@playwright/test";
import { openBrowser } from "./support.ts";
import { creatorJourney, trackErrors } from "./journey.ts";

// A local server and Lean stay running. Fail the pitch if it needs anything
// outside this loopback origin, including a live catalog, model or hosted font.
export async function offlineDemo(url:string,version:string) {
  const origin=new URL(url).origin;
  assert.equal(new URL(url).hostname,"127.0.0.1");
  const script=await readFile("docs/DEMO.md","utf8");
  const typed=script.match(/^> (.+)$/m)?.[1]?.trim();
  assert.ok(typed,"Add the spoken proposal to the demo script");
  const browser=await openBrowser();
  const external:string[]=[];
  const checked:string[]=[];
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:"block"});
    const errors=trackErrors(page);
    const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
    await page.route("**/*",async route=>{
      const request=route.request(), endpoint=new URL(request.url());
      if(endpoint.origin!==origin || endpoint.pathname.includes("/api/whop/") ||
        (request.method()!=="GET" && !(request.method()==="POST" && /\/api\/(parse|analyze|repair)$/.test(endpoint.pathname)))) {
        external.push(request.method()+" "+endpoint.origin);
        return route.abort();
      }
      return route.continue();
    });
    page.on("response",res=>{if (res.status()>=400) errors.push("Local response "+res.status());});
    const creatorMs=await creatorJourney(page,url,{typed,fits:true});
    await see(page.locator("[data-version]")).toHaveAttribute("data-version",version);
    await see(page.getByText("Connected",{exact:true})).toBeAttached();
    assert.equal(new URL(page.url()).pathname,"/v/"+version+"/");
    checked.push("typed rule","cancellation","expiry","repair","proof");
    await click("Examples");
    await page.getByRole("button",{name:/Graduation plan/}).click();
    await see(page.locator("[data-blocker]")).toContainText("Fall 2027");
    await see(page.locator("[data-earliest]")).toHaveText("Spring 2028");
    await page.getByLabel("Foundations complete").check();
    await see(page.locator("[data-earliest]")).toHaveText("Spring 2027");
    await click("Undo");
    await see(page.locator("[data-earliest]")).toHaveText("Spring 2028");
    checked.push("graduation","undo");
    await click("Examples");
    await page.getByRole("button",{name:/Membership access/}).click();
    await see(page.getByRole("textbox",{name:"Proposed rule"})).toHaveValue(typed);
    assert.deepEqual(external,[]);
    assert.deepEqual(errors,[]);
    assert.ok(creatorMs<90_000);
    return {version,creatorMs,checked,external,errors};
  } finally { await browser.close(); }
}
