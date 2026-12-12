import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { basename, join, resolve } from "node:path";
import { buildRelease } from "./build.ts";
import { buildPortable } from "./portable.ts";

// Use the same checks and reporting in the checkout and the isolated copy.
export const latestStage=24;
export function requiredSuites(target:string) {
  if (!/^m\d{2}$/.test(target) || target<"m01" || Number(target.slice(1))>latestStage) throw Error("Unknown milestone");
  const n = Number(target.slice(1));
  const extensions = [
    "inputs", "document", "question-document", "partial", "follow", "receipts", "comparison", "combinations", "interpretation", "feedback",
    "preview", "questions", "creator", "requirements", "answers", "alternatives", "sentences", "wording",
    "drafts", "pdf", "find", "qualifiers", "plans", "literal", "spelling", "builder", "dialogs", "bounds", "portable", "practice"
  ];
  return ["environment", ...Array.from({ length: n }, (_, i) => "m" + String(i + 1).padStart(2, "0")),
    ...(n >= 14 ? extensions : [])]
    .map(id => "tests/" + id + ".test.ts");
}

export async function runGates(target:string, root:string, id:string) {
  const suites=requiredSuites(target);
  for (const suite of suites) {
    if (!existsSync(suite)) throw Error("Missing required suite " + suite);
  }

  mkdirSync(root, { recursive: true });
  function run(task: string, args: string[]) {
    const result = spawnSync(process.execPath, args, {
      stdio: "inherit", windowsHide:true, env: { ...process.env, CANDIDATE_ROOT: root, CANDIDATE_ID: id },
      timeout: 1_200_000
    });
    if (result.error) throw result.error;
    if (result.status !== 0) throw Error("FAIL " + task);
    console.log("PASS", task);
  }
  run("type checking", ["node_modules/typescript/bin/tsc", "--noEmit"]);
  const directory = await buildRelease(root, id);
  if (Number(target.slice(1))>=14) await buildPortable(root,id);
  const report = join(root, "results.json");
  run("Vitest", ["node_modules/vitest/vitest.mjs", "run", ...suites,
    "--reporter=default", "--reporter=json", "--outputFile.json=" + report]);

  type FileResult = { name: string; status: string; assertionResults: { status: string }[] };
  const results: { success: boolean; testResults: FileResult[] } = JSON.parse(readFileSync(report, "utf8"));
  if (!results.success) throw Error("Failed test run");
  for (const suite of suites) {
    const result = results.testResults.find(f => basename(f.name) === basename(suite));
    if (result?.status !== "passed" || !result.assertionResults.length ||
        result.assertionResults.some(test => test.status !== "passed")) throw Error("Missing, failed or skipped checks in " + suite);
    console.log("PASS", suite, result.assertionResults.length);
  }
  console.log("Cumulative verification passed through", target);
  return directory;
}

// Called only in the unpacked copy. No nested archive or Git dependency.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const id=process.argv[2];
  if (!/^[0-9a-f]{40}$/.test(id)) throw Error("Expected an exact commit");
  const target=process.argv[3];
  if (target!=="m14" && target!=="m15" && target!=="m24") throw Error("Expected a release milestone");
  await runGates(target,resolve(".preview","snapshot"),id);
}
