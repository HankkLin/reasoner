import { expect, test } from "vitest";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { offlineDemo } from "./offline.ts";
import { checkRefs } from "../scripts/publication.ts";
import { checkIdentical } from "../scripts/reproduce.ts";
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

test("release instructions, pinned runtime and dependency lock agree with executable scripts",async()=>{
  const read=(...parts:string[])=>readFile(join(...parts),"utf8");
  const pkg=JSON.parse(await read("package.json"));
  const lock=JSON.parse(await read("package-lock.json")).packages;
  const setup=await read("README.md");
  const toolchain=(await read("lean-toolchain")).trim().split(":v")[1];
  expect(setup).toContain(toolchain);
  for (const command of ["npm ci","npm run build","npm run activate","npm run preview","npm run verify -- --through m14","npm run release:check","npm run release:status"]) {
    expect(setup).toContain(command);
    if(command.startsWith("npm run ")) expect(pkg.scripts[command.split(" ")[2]]).toBeTruthy();
  }
  for(const group of ["dependencies","devDependencies"]) {
    expect(lock[""][group]).toEqual(pkg[group]);
    for(const [name,version] of Object.entries(pkg[group])) {
      expect(lock["node_modules/"+name]?.version).toEqual(version);
      expect(JSON.parse(await read("node_modules",name,"package.json")).version).toEqual(version);
    }
  }
});

test("publication checks reject missing and mismatched remote tags, branches or release artifacts",()=>{
  const sha="a".repeat(40),other="b".repeat(40);
  const refs=(main:string,tag:string)=>main+"\trefs/heads/main\n"+tag+"\trefs/tags/m14";
  expect(()=>checkRefs(sha,refs(sha,sha))).not.toThrow();
  for (const bad of [refs(sha,other),refs(other,sha),"",sha+"\trefs/heads/main"]) expect(()=>checkRefs(sha,bad)).toThrow();
  const files={"web/index.html":"a","server/api.ts":"b","proof/manifest.json":"c"};
  expect(checkIdentical(files,files)).toMatch(/^[a-f0-9]{64}$/);
  expect(()=>checkIdentical(files,{})).toThrow();
  expect(()=>checkIdentical(files,{...files,"website":"unexpected"})).toThrow();
  for(const name of Object.keys(files)) expect(()=>checkIdentical(files,{...files,[name]:"altered"})).toThrow();
});

test("a production build cannot drop test tools from the clean archive install",async()=>{
  const {snapshotEnvironment}=await import("../scripts/reproduce.ts");
  const env=snapshotEnvironment({NODE_ENV:"production",npm_config_omit:"dev",NPM_CONFIG_PRODUCTION:"1",
    npm_config_only:"prod",VITE_TEST:"fixture",WHOP_SAMPLE:"fixture",OPENAI_SAMPLE:"fixture",
    CANDIDATE_ID:"parent",NODE_PATH:"parent",npm_config_cache:"isolated",PATH:"lean"});
  expect(env).toEqual({npm_config_cache:"isolated",PATH:"lean"});
});
