import { execFileSync } from "node:child_process";
import { mkdir, readFile, copyFile, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { binaryName, digest, policy, proofSource, properties, evaluate } from "../server/proof.ts";

const files = ["lean-toolchain", "formal/lakefile.lean", "formal/Policy.lean", "formal/Main.lean"];
const allowed = new Set(["propext", "Quot.sound", "Classical.choice"]);

export function auditLean(code: string) {
  if (/\b(sorry|sorryAx|admit|axiom|unsafe|native_decide)\b|^\s*axioms\b/m.test(code)) {
    throw Error("Unchecked proof or extra axiom");
  }
}

export async function compileProof(destination: string) {
  // Each build starts without oleans, native objects or a captured proof transcript.
  const work = resolve(".preview", "formal", randomUUID());
  await mkdir(work, { recursive: true });
  const sources = await Promise.all(files.map(async name => {
    const source = (await readFile(name, "utf8")).replaceAll("\r\n", "\n").trimEnd();
    if (name.endsWith(".lean")) auditLean(source);
    await writeFile(join(work, basename(name)), source + "\n");
    return source;
  }));
  const source = digest(JSON.stringify(sources));
  if (source !== proofSource) throw Error("Formal sources changed. Review before pinning " + source);
  const config = { cwd: work, timeout: 90_000, encoding: "utf8" as const, windowsHide: true };
  const actual = execFileSync("lean", ["--version"], config);
  if (!actual.includes("version " + sources[0].split(":v")[1] + ",")) throw Error("Unexpected Lean toolchain");
  execFileSync("lake", ["build"], config);
  const audit = execFileSync("lean", ["Policy.lean"], config);
  if (/warning|sorryAx|error:/i.test(audit)) throw Error(audit);
  for (const property of properties) {
    const line = audit.split(/\r?\n/).find(line => line.startsWith("'" + property + "' "));
    const axioms = line?.match(/depends on axioms: \[(.*)\]/)?.[1].split(", ");
    if (!line || (!line.includes("does not depend on any axioms") && !axioms?.every(x => allowed.has(x)))) {
      throw Error("Missing or unexpected Lean dependencies: " + property);
    }
    console.log("PASS", line);
  }
  const out = join(destination, "proof");
  await mkdir(out, { recursive: true });
  const path = join(out, binaryName);
  await copyFile(join(work, ".lake", "build", "bin", binaryName), path);
  const binary = digest(await readFile(path));
  await writeFile(join(out, "manifest.json"), JSON.stringify({ source, binary, policy, theorems: properties }));
  const probe = await evaluate(destination, { policy, expired: "pro", grants: [
    { membership: "life", benefit: "course" }, { membership: "pro", benefit: "course" }
  ] });
  if (!probe || probe.grants.length !== 1) throw Error("Compiled proof probe failed");
  console.log("PASS clean Lean build and executable", policy, source.slice(0, 12));
}
