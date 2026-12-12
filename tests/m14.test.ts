import { expect, test } from "vitest";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { offlineDemo } from "./offline.ts";
import { testPreview } from "./support.ts";

test("the pitch supplies a typed rule, an offline fallback and the proposed subscription",async()=>{
  const script=await readFile("docs/DEMO.md","utf8");
  expect(script).toMatch(/^> When .+expires.+access\.$/m);
  expect(script).toContain("Continue locally");
  expect(script).toContain("proposed subscription");
  expect(script).toContain("View proof");
  expect(script).toContain("Graduation plan");
});

test("the written pitch completes against a newly staged build with external requests blocked",async()=>{
  const pair=await testPreview();
  try {
    const result=await offlineDemo(pair.url,pair.version);
    expect(result.creatorMs).toBeLessThan(90_000);
    expect(result.errors).toEqual([]);
    expect(result.external).toEqual([]);
    expect(result.checked).toContain("graduation");
    console.log("PASS offline pitch",JSON.stringify(result));
  } finally {await pair.stop();}
},105_000);
