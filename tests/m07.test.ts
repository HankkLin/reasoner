import { expect, test } from "vitest";
import { readWhop, apiVersion, type Transport } from "../server/whop.ts";
import { expect as see } from "@playwright/test";
import { openBrowser, testPreview } from "./support.ts";

const keys = {
  catalog: { token: "catalog-fixture", account: "biz_example" },
  sandbox: { token: "test-fixture", account: "biz_isolated" }
};
const product = {
  id: "prod_example", title: "Drawing lab", account: { id: "biz_example" },
  default_variant: { billing_type: "one_time" },
  experiences: [{ id: "exp_1", name: "Sketches" }, {name: "Office hours"}],
  metadata: { private: "never-display" }, internal_notes: "never-display"
};
const page = (data: unknown[], next?: string) => Response.json({
  data, page_info: {has_next_page: !!next, end_cursor: next ?? null}
}, { headers: { "Api-Version-Date": apiVersion } });

test("paginated public reads never send keys, ignore private fields, and follow an opaque cursor", async () => {
  const seen: string[] = [];
  const transport: Transport = async (url, config) => {
    expect(url.origin + url.pathname).toBe("https://api.whop.com/api/v1/products");
    expect(config.method).toBe("GET");
    expect(config.redirect).toBe("error");
    expect(new Headers(config.headers).has("Authorization")).toBe(false);
    expect(new Headers(config.headers).get("Api-Version-Date")).toBe("2026-12-09-3");
    expect(url.searchParams.has("account_id")).toBe(false);
    seen.push(url.searchParams.get("after") ?? "");
    return seen.length === 1 ? page([product], "abc==+/") : page([{title: "Second", id: "prod_b", experiences: null}]);
  };
  const first = await readWhop("public", "", keys, transport);
  expect(first).toMatchObject({ok:true, source:"public", next:"abc==+/",
    items:[{title:"Drawing lab",billing:"One-time",experiences:["Sketches","Office hours"]}]});
  expect(JSON.stringify(first)).not.toContain("never-display");
  if (!first.ok || !first.next) throw Error("missing page");
  const next = await readWhop("public", first.next, keys, transport);
  expect(next).toMatchObject({ok:true, next:null, items:[{title:"Second",billing:"Unknown",experiences:[]}]});
  expect(seen).toEqual(["", "abc==+/"]);
});

test("credentialed catalog and sandbox use distinct hosts, filters and keys", async () => {
  const calls: string[] = [];
  const transport: Transport = async (url, config) => {
    calls.push([url.host, url.pathname, url.searchParams.get("account_id"), new Headers(config.headers).get("Authorization"), config.method].join(" "));
    if (url.pathname.endsWith("products")) return page([product]);
    const base = { id:"mem_hidden", product, account: {id: "biz_isolated"}, status:"active",
      phone_number: "never-display", user:{name:"never-display"}, license_key:"never-display" };
    return page([{ ...base, cancel_at_period_end:true, current_period_end:"2099-12-20T00:00:00Z" },
      { ...base, cancel_at_period_end:false, variant:{billing_type:"one_time"} }, { ...base, status:"unrecognized" }]);
  };
  const catalog = await readWhop("catalog", "", keys, transport);
  expect(catalog.ok).toBe(true);
  const sandbox = await readWhop("sandbox", "", keys, transport);
  expect(calls).toEqual([
    "api.whop.com /api/v1/products biz_example Bearer catalog-fixture GET",
    "sandbox-api.whop.com /api/v1/memberships biz_isolated Bearer test-fixture GET"
  ]);
  expect(sandbox).toMatchObject({ok:true,items:[
    {status:"Renewal stopped",periodEnd:"2099-12-20T00:00:00Z"},
    {billing:"One-time",status:"Active"}, {status:"Unknown"}]});
  expect(JSON.stringify(sandbox)).not.toMatch(/never-display|mem_hidden|biz_isolated|test-fixture/);
});

test("missing credentials, key reuse and mismatched account responses fail closed", async () => {
  let calls = 0;
  const transport: Transport = async () => { calls++; return page([{ ...product, account:{id:"biz_wrong"} }]); };
  expect(await readWhop("catalog", "", {}, transport)).toMatchObject({ok:false,reason:"unconfigured"});
  expect(await readWhop("sandbox", "", {catalog: keys.catalog}, transport)).toMatchObject({ok:false,reason:"unconfigured"});
  expect(await readWhop("sandbox", "", {...keys, sandbox: keys.catalog}, transport)).toMatchObject({ok:false,reason:"unconfigured"});
  expect(calls).toBe(0);
  expect(await readWhop("catalog", "", keys, transport)).toMatchObject({ok:false,reason:"invalid"});
});

test.each([[401,"unauthorized"],[403,"unauthorized"],[429,"rate-limited"],[503,"offline"]] as const)(
  "HTTP %i has a labeled fallback without leaking the response", async (status, reason) => {
    const data = await readWhop("catalog", "", keys, async () => new Response("never-display", {status}));
    expect(data).toMatchObject({ok:false, reason});
    expect(JSON.stringify(data)).not.toContain("never-display");
  });

test("malformed products, missing pagination and mismatched API version never become catalog evidence", async () => {
  for (const response of [page([{id:"bad"}]), page([{}]), Response.json({data:[product]}),
    new Response("bad-json"), Response.json({data:[product],page_info:{has_next_page:false}}, {headers:{"Api-Version-Date":"old"}})]) {
    expect(await readWhop("public","",{},async()=>response)).toMatchObject({ok:false,reason:"invalid"});
  }
  expect(await readWhop("public","next",{},async()=>page([product],"next"))).toMatchObject({ok:false,reason:"invalid"});
});

test("delayed, offline and successful retry stay isolated and recover in under five seconds", async () => {
  const start = performance.now();
  const stalled: Transport = (_, options) => new Promise((_, reject) => {
    options.signal?.addEventListener("abort", () => reject(Error("aborted")), {once:true});
  });
  expect(await readWhop("public","",{},stalled,35)).toMatchObject({ok:false,reason:"timeout"});
  expect(await readWhop("public","",{},async()=>{throw Error("offline");})).toMatchObject({ok:false,reason:"offline"});
  expect((await readWhop("public","",{},async()=>page([product]))).ok).toBe(true);
  expect(performance.now() - start).toBeLessThan(5000);
});

test("no write route or browser-supplied account and endpoint override", async () => {
  const pair = await testPreview();
  try {
    for (const path of ["/api/whop/products", "/api/whop/sandbox/memberships"]) {
      for (const method of ["POST","PUT","DELETE","PATCH"]) expect((await fetch(pair.api + path, {method})).status).toBe(404);
      expect((await fetch(pair.api + path + "?url=elsewhere&account_id=arbitrary")).status).toBe(400);
    }
  } finally { await pair.stop(); }
});

test("offline recovery, pagination, mapping edits and explicit confirmation in the browser", async () => {
  const pair = await testPreview();
  const browser = await openBrowser();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4500);
    const click = (name: string) => page.getByRole("button", {name, exact:true}).click();
    const time = "2026-12-10T12:00:00.000Z";
    let request = 0;
    await page.route("**/api/whop/**", async route => {
      const url = new URL(route.request().url());
      expect(route.request().method()).toBe("GET");
      if (url.pathname.endsWith("memberships")) {
        await route.fulfill({json: {source:"sandbox",ok:false,reason:"unconfigured"}}); return;
      }
      const second = url.searchParams.has("after");
      await route.fulfill({json: request++ === 0 ? {ok:false,source:"public",reason:"offline"} : {
        ok:true, source:"public", asOf:time, next: second ? null : "abc",
        items:[{ title:second ? "Studio" : "Art lab", billing:"Recurring", experiences:second ? ["Course", "Forum"] : ["Sketches"] }]
      }});
    });
    await page.goto(pair.url);
    await click("Review rule");
    await click("Browse Whop");
    const dialog = page.getByRole("dialog");
    await see(dialog).toContainText("unavailable");
    await click("Try again");
    await see(dialog).toContainText("Art lab");
    await see(dialog).toContainText("Sketches");
    await click("Next products");
    await see(dialog).toContainText("Studio");
    await click("Use for Pro");
    await see(page.getByRole("textbox", { name: "Pro grants" })).toHaveValue("Course, Forum");
    await see(page.locator("main")).toContainText("Studio");
    await see(page.locator("[data-verdict]")).toHaveCount(0);
    await click("Browse Whop");
    await click("Sandbox");
    await see(dialog).toContainText("not configured");
    await page.keyboard.press("Escape");
    await click("Confirm and replay");
    await page.getByRole("button", {name:/Pro expires/}).click();
    await see(page.locator("[data-verdict]")).toHaveText("Conflict");
    await see(page.locator('[data-grant="Pro → Forum"]')).toHaveAttribute("data-state","ended");
    await click("See evidence");
    await see(dialog).toContainText("public");
    await see(dialog).toContainText("Pro · public read");
    await see(dialog).toContainText("2026");
  } finally { await browser.close(); await pair.stop(); }
});
