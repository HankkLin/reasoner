import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { runGates } from "./gates.ts";
import { cleanRevision, reproduce } from "./reproduce.ts";

const [flag, target, ...extra] = process.argv.slice(2);
if (extra.length || flag !== "--through" || !/^m(0[1-9]|1[0-4])$/.test(target)) {
  throw Error("Usage: npm run verify -- --through m01 (through m14)");
}

const run="test-"+randomUUID();
const id=target==="m14" ? cleanRevision() : run;
const directory=await runGates(target,resolve(".preview","checks",run),id);
if (target==="m14") await reproduce(id,directory);
