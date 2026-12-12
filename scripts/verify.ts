import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { runGates, requiredSuites, latestStage } from "./gates.ts";
import { cleanRevision, reproduce } from "./reproduce.ts";

const [flag, target, ...extra] = process.argv.slice(2);
if (extra.length || flag !== "--through" || !target) {
  throw Error("Usage: npm run verify -- --through m01 (through m"+latestStage+")");
}
requiredSuites(target);

const run="test-"+randomUUID();
const release=target==="m14" || target==="m15" || target==="m24";
const id=release ? cleanRevision() : run;
const directory=await runGates(target,resolve(".preview","checks",run),id);
if (release) await reproduce(id,directory,target);
