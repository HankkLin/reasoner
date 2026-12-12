import {test,expect} from "vitest";
import { expect as see } from "@playwright/test";
import {openBrowser,testPreview} from "./support.ts";
import {scan,layout} from "./accessibility.ts";
import {proofSource,properties,policy,scope} from "../server/proof.ts";

test("check the pinned local preview, proof runtime and default revision without losing the draft",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage({viewport:{width:360,height:740}});
    page.setDefaultTimeout(4500);
    const outgoing:string[]=[];
    const addresses:string[]=[];
    await page.route("**/*",route=>{
      const r=route.request(),u=new URL(r.url());
      if(u.origin!==pair.url||u.pathname.includes("whop")||r.method()!=="GET"){
        outgoing.push(r.method()+" "+u.origin);
        return route.abort();
      }
      addresses.push(u.pathname);
      return route.continue();
    });
    const draft="When Gold expires, remove its benefits.";
    await page.goto(pair.url);
    await page.getByLabel("Proposed rule").fill(draft);
    const button=(name:string)=>page.getByRole("button",{name,exact:name!=="Preview version"});
    await button("Preview version").press("Enter");
    const dialog=page.getByRole("dialog");
    await see(dialog).toContainText("Lean check ready",{timeout:3000});
    await see(dialog).toContainText("default preview");
    await see(dialog.locator("code").first()).toBeVisible();
    await see(dialog).toContainText(pair.version.slice(0,12));
    await see(dialog).toContainText(proofSource.slice(0,12));
    await see(dialog).toContainText("one user");
    await see(dialog.getByRole("link")).toHaveCount(0);
    await scan(page,"local readiness");
    await layout(page,"local readiness");
    const refresh=button("Recheck");
    await refresh.focus();
    await refresh.press("Enter");
    await see(refresh).toBeEnabled();
    await see(refresh).toBeFocused({timeout:750});
    await see(dialog).toContainText("Lean check ready");
    expect(addresses.filter(s=>s.endsWith("/api/verification")).length).toBe(2);
    expect(outgoing).toEqual([]);
    await page.keyboard.press("Escape");
    await see(button("Preview version")).toBeFocused();
    await see(page.getByLabel("Proposed rule")).toHaveValue(draft);
  }finally{await browser.close();await pair.stop()}
});

test("the readiness panel rejects a stale proof or server and recovers from invalid default metadata",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const page=await browser.newPage();
    page.setDefaultTimeout(4500);
    const click=(name:string)=>page.getByRole("button",{name,exact:name!=="Preview version"}).click();
    await page.goto(pair.url);
    await see(page.getByText("Connected",{exact:true})).toBeAttached();
    const dialog=page.getByRole("dialog");
    const proof={available:true,source:proofSource,version:pair.version,policy,properties,scope};
    let value:unknown={...proof,version:"wrong"};
    let version=pair.version;
    let active:unknown={};
    await page.route("**/api/verification*",r=>r.fulfill({contentType:"application/json",body:JSON.stringify(value)}));
    await page.route("**/api/health",r=>r.fulfill({json:{ok:true,version}}));
    await page.route("**/versions",r=>r.fulfill({json:{current:active}}));
    await click("Preview version");
    await see(dialog).toContainText("Proof unavailable",{timeout:1000});
    await see(dialog).toContainText("Couldn’t check");
    await see(dialog.getByRole("link")).toHaveCount(0);
    for(const stale of [{...proof,available:false},{...proof,source:proofSource.slice(0,12)},{...proof,properties:[]},
      {...proof,policy:"old"},{...proof,scope:"all accounts"},null]){
      value=stale;
      await click("Recheck");
      await see(page.getByRole("button",{name:"Recheck"})).toBeEnabled();
      await see(dialog).toContainText("Proof unavailable");
      await see(dialog).not.toContainText("Lean check ready");
    }
    version="wrong";
    value=proof;
    active="next-preview";
    await click("Recheck");
    await see(dialog).toContainText("Version mismatch");
    await see(dialog).not.toContainText("Lean check ready");
    await see(dialog.getByRole("link",{name:"Use default preview"})).toHaveAttribute("href","/v/next-preview/",{timeout:650});
    version=pair.version;
    active=pair.version;
    await click("Recheck");
    await see(dialog).toContainText("Lean check ready");
    await see(dialog.getByRole("link")).toHaveCount(0);
  }finally{await browser.close();await pair.stop()}
});

test("offline checks time out and a late response from a closed panel cannot enable a proof",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  const hold=Promise.withResolvers<void>();
  try{
    const page=await browser.newPage();
    const dialog=page.getByRole("dialog");
    const button=(name:string)=>page.getByRole("button",{name,exact:name!=="Preview version"});
    page.setDefaultTimeout(5000);
    await page.goto(pair.url);
    await see(page.getByText("Connected",{exact:true})).toBeAttached();
    let count=0;
    await page.route("**/api/verification",async route=>{
      if(++count===1){
        await hold.promise;
        await route.fulfill({json:{available:false}});
      } else await route.continue();
    });
    await button("Preview version").click();
    await expect.poll(()=>count,{timeout:1200}).toBe(1);
    await page.keyboard.press("Escape");
    await button("Preview version").click();
    await see(dialog).toContainText("Lean check ready");
    hold.resolve();
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    await see(dialog).toContainText("Lean check ready");
    const release=Promise.withResolvers<void>();
    await page.route("**/api/health",async r=>{
      await release.promise;
      await r.abort();
    });
    try{
      await button("Recheck").click();
      await see(dialog).toContainText("Offline",{timeout:4500});
      await see(dialog).toContainText("Proof unavailable");
      await see(button("Recheck")).toBeEnabled();
    }finally{release.resolve()}
    await page.unroute("**/api/health");
    await button("Recheck").click();
    await see(dialog).toContainText("Lean check ready");
  }finally{hold.resolve();await browser.close();await pair.stop()}
});

test("a pending connection keeps its accessible name and fits narrow phones before and after health returns",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  let release!:()=>void;
  const held=new Promise<void>(resolve=>{release=resolve});
  try{
    const page=await browser.newPage({viewport:{width:320,height:568}});
    await page.route("**/api/health",async route=>{await held;await route.continue()});
    await page.goto(pair.url+"/#practice-05");
    const version=page.locator("button[data-version]");
    await see(version).toHaveAccessibleName(/Preview version Connecting/);
    const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    expect.soft(await fits()).toBe(0);
    release();
    await see(version).toHaveAccessibleName(/Preview version Connected/);
    expect(await fits()).toBe(0);
    const draft=page.getByLabel("Proposed rule");
    await see(draft).toHaveValue(/Will Studio stay when "Gold Plus" expires\?/);
    expect(await draft.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1);
  }finally{release();await browser.close();await pair.stop()}
});
