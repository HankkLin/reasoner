import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect as see } from "@playwright/test";
import { expect, test } from "vitest";
import { latestStage,requiredSuites } from "../scripts/gates.ts";
import { checkRefs } from "../scripts/publication.ts";
import { portableFile } from "../scripts/release.ts";
import { trackErrors } from "./journey.ts";
import { policyPdf } from "./pdf-cases.ts";
import { openBrowser, testPreview } from "./support.ts";

test("the technical release runs every suite and keeps the earlier release reproducible",async()=>{
  const files=(await readdir("tests")).filter(name=>name.endsWith(".test.ts")).map(name=>"tests/"+name).sort();
  const latest=latestStage;
  for(let n=14;n<=latest;n++) {
    const expected=files.filter(file=>Number(file.match(/\/m(\d+)\.test\.ts$/)?.[1]??0)<=n);
    expect(requiredSuites("m"+n).sort()).toEqual(expected);
  }
  for(const bad of ["m00","m"+(latest+1),"m015","15","m15-draft"]) expect(()=>requiredSuites(bad)).toThrow();
  const pkg=JSON.parse(await readFile("package.json","utf8"));
  expect(pkg.scripts["release:check"]).toBe("node scripts/verify.ts --through m15");
});

test("publication requires the new tag even when main and the old release are known",()=>{
  const before="a".repeat(40),now="b".repeat(40);
  const refs=now+"\trefs/heads/main\n"+before+"\trefs/tags/m14";
  expect(()=>checkRefs(now,refs+"\n"+now+"\trefs/tags/m15","m15")).not.toThrow();
  for(const bad of [refs,refs+"\n"+before+"\trefs/tags/m15",now+"\trefs/tags/m15",refs.replace(now,before)+"\n"+now+"\trefs/tags/m15"])
    expect(()=>checkRefs(now,bad,"m15")).toThrow();
});

function standalone() {
  const id=process.env.CANDIDATE_ID || "test-"+randomUUID();
  const root=process.env.CANDIDATE_ROOT || resolve(".preview","tests",randomUUID());
  if(!process.env.CANDIDATE_ROOT) execFileSync(process.execPath,["scripts/portable.ts",id],{
    env:{...process.env,NODE_ENV:"production",TEST_BUILD_ROOT:root},windowsHide:true
  });
  return pathToFileURL(portableFile(root,id)).href;
}

test.each(["server","file"])("question, PDF, exception search and repair remain consistent across display changes · %s",async mode=>{
  const offline=mode==="file";
  const pair=offline?undefined:await testPreview();
  const browser=await openBrowser();
  try {
    const url=pair?.url ?? standalone();
    const page=await browser.newPage({offline,serviceWorkers:"block",viewport:{width:568,height:320},reducedMotion:"reduce"});
    const errors=trackErrors(page),blocked:string[]=[],posted:string[]=[];
    page.setDefaultTimeout(5500);
    await page.context().route("**/*",route=>{
      const r=route.request(),target=new URL(r.url());
      const allowed=offline ? r.method()==="GET" && (target.href===url || target.protocol==="blob:") :
        target.origin===url && !target.pathname.includes("/whop/");
      if(!allowed){blocked.push(target.protocol);return route.abort()}
      if(r.method()!=="GET") posted.push(r.postData()??"");
      return route.continue();
    });
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const click=(name:string)=>button(name).click();
    const question="Will I keep access to Office hours when Gold expires?";
    const terms=["Lifetime grants: Workshop.","Gold grants: Workshop, Office hours.",
      "When Gold expires, remove all Gold benefits.","Keep lifetime access."];
    const otherPlan="Silver only if the account is current.";
    const draft=page.getByLabel("Proposed rule",{exact:true});
    await page.goto(url);
    await draft.fill(question);
    await click("Use a document");
    await see(page.getByRole("checkbox",{name:/Keep my question/})).toBeChecked();
    await page.getByLabel("Policy file").setInputFiles({name:"sample-m15.pdf",mimeType:"application/pdf",
      buffer:policyPdf([[otherPlan,...terms.slice(0,2)],terms.slice(2)])});
    await see(page.getByRole("textbox",{name:"Policy text",exact:true})).toHaveValue([otherPlan,...terms].join("\n\n"));
    await click("Choose paragraphs");
    const rows=page.getByRole("group",{name:"Policy paragraphs"}).getByRole("checkbox");
    await click("Select all");
    await rows.first().uncheck();
    await click("Review line 1");
    const mark=page.locator(".paragraphs mark");
    await see(mark).toHaveText("only if");
    await see(mark).toBeInViewport({ratio:1});
    const search=page.getByRole("searchbox",{name:"Find in policy"});
    await search.fill("Workshop");
    await search.press("Enter");
    await see(page.locator("[data-matches]")).toContainText("2 of 2");
    await see(mark).toBeInViewport({ratio:1});
    await see(button("Previous match")).toBeInViewport({ratio:1});
    await see(rows.first()).not.toBeChecked();
    await see(button("Use selected text")).toBeDisabled();
    await page.getByRole("checkbox",{name:/compared.*PDF/i}).check();
    await click("Use selected text");
    await page.setViewportSize({width:1280,height:720});
    await see(draft).toHaveValue(question+"\n"+terms.join("\n\n"));
    expect(posted).toEqual([]);
    await click("Review rule");
    await see(page.getByLabel("Benefit to check")).toHaveValue("Office hours");
    await click("Confirm and replay");
    await click("Next step");
    await click("Next step");
    await see(page.locator("[data-summary]")).toContainText("paid period");
    await click("Next step");
    const answer=page.locator("[data-focus-answer]"),verdict=page.locator("[data-verdict]");
    await see(answer).toHaveAttribute("data-focus-answer","ended");
    await see(verdict).toHaveText("Conflict");
    await page.getByRole("combobox",{name:"Follow a benefit"}).selectOption("Workshop");
    await see(answer).toHaveAttribute("data-focus-answer","lost");
    await click("Repair rule");
    await see(verdict).toHaveText(offline?"Possible":"Verified");
    await see(answer).toHaveAttribute("data-focus-answer","kept");
    await see(button("View proof")).toHaveCount(offline?0:1);
    await click("Compare rules");
    const table=page.getByRole("table");
    await see(table.getByRole("row",{name:/Workshop/}).getByRole("cell")).toHaveText(["Lost","Kept"]);
    await see(table.getByRole("row",{name:/Office hours/}).getByRole("cell")).toHaveText(["Ends","Ends"]);
    await page.keyboard.press("Escape");
    await click("Undo repair");
    await see(verdict).toHaveText("Conflict");
    if(offline) expect(posted).toEqual([]);
    else expect(JSON.parse(posted[0])).toEqual({domain:"membership",text:question+"\n"+terms.join("\n\n")});
    for(const body of posted) for(const hidden of [otherPlan,"%PDF","sample-m15.pdf"]) expect(body).not.toContain(hidden);
    expect(blocked).toEqual([]);
    expect(errors).toEqual([]);
  } finally {await browser.close();await pair?.stop()}
});
