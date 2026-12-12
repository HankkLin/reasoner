import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { basename, join, resolve } from "node:path";
import { buildRelease } from "./build.ts";

const [flag, target, ...extra] = process.argv.slice(2);
if (extra.length || flag !== "--through" || !/^m(0[1-9]|1[0-4])$/.test(target)) {
  throw Error("Usage: npm run verify -- --through m01 (through m14)");
}
const n = Number(target.slice(1));
const suites = ["environment", ...Array.from({ length: n }, (_, i) => "m" + String(i + 1).padStart(2, "0"))]
  .map(id => "tests/" + id + ".test.ts");
for (const suite of suites) {
  if (!existsSync(suite)) throw Error("Missing required suite " + suite);
}

const id = "test-" + randomUUID();
const root = resolve(".preview", "checks", id);
mkdirSync(root, { recursive: true });
function run(task: string, args: string[]) {
  const result = spawnSync(process.execPath, args, {
    stdio: "inherit", env: { ...process.env, CANDIDATE_ROOT: root, CANDIDATE_ID: id },
    timeout: 600_000
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error("FAIL " + task);
  console.log("PASS", task);
}
run("type checking", ["node_modules/typescript/bin/tsc", "--noEmit"]);
await buildRelease(root, id);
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
