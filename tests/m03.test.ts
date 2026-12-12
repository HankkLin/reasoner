import { beforeAll, expect, test } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { evaluate, policy, binaryName } from "../server/proof.ts";
import { compileProof, auditLean } from "../scripts/lean.ts";
import { testPreview } from "./support.ts";

const root = resolve(".preview", "challenge", randomUUID());
const candidate = process.env.CANDIDATE_ROOT && process.env.CANDIDATE_ID;
const dir = candidate ? join(process.env.CANDIDATE_ROOT!, "builds", candidate) : root;
const exe = join(dir, "proof", binaryName);
const lifetime = { membership: "Lifetime", benefit: "Course" };
const pro = { membership: "Pro", benefit: "Course" };
const chat = { membership: "Pro", benefit: "Chat" };
const other = { membership: "Other", benefit: "Channel" };
const grants = [lifetime, pro, chat, other];
beforeAll(async () => {
  await mkdir(root, { recursive: true });
  if (!candidate) await compileProof(root);
});

test("clean artifact records both Lean theorems with only kernel dependencies", async () => {
  const manifest = JSON.parse(await readFile(join(dir, "proof", "manifest.json"), "utf8"));
  expect(manifest.policy).toBe(policy);
  expect(manifest.theorems).toEqual(["preservesSharedBenefit", "revokeIdempotent"]);
  expect(manifest.source).toMatch(/^[a-f0-9]{64}$/);
  for (const hole of ["example : True := by sorry", "axiom bogus : False", "example : True := by admit"]) {
    expect(() => auditLean(hole)).toThrow();
  }
});

test("replacing membership-specific removal with benefit-wide removal breaks the Lean property", async () => {
  const src = await readFile("formal/Policy.lean", "utf8");
  const faulty = src.replace("grants.filter (fun g => g.membership != expired)",
    "grants.filter (fun g => !grants.any (fun x => x.membership == expired && x.benefit == g.benefit))");
  expect(faulty).not.toBe(src);
  const prefix = faulty.slice(0, faulty.indexOf("theorem preservesSharedBenefit"));
  const assertion = 'example : (⟨"life", "course"⟩ : Grant) ∈ revoke "pro" [⟨"life", "course"⟩, ⟨"pro", "course"⟩] := by decide';
  await writeFile(join(root, "Faulty.lean"), prefix + "\n" + assertion + "\n");
  const result = spawnSync("lean", ["Faulty.lean"], { cwd: root, encoding: "utf8", timeout: 30_000 });
  expect(result.status).toBe(1);
  expect(result.stdout).toMatch(/decide.+(?:false|failed)/is);
  expect(result.stdout).not.toMatch(/unknown|syntax error/i);
});

test("the actual binary preserves exactly the independent grants and repeated expiry is a no-op", async () => {
  let max = 0;
  for (const [items, expired] of [
    [[], "Pro"], [[lifetime], "Pro"], [[pro, chat], "Pro"], [grants, "Pro"], [grants, "Lifetime"],
    [grants, "Other"], [grants, "Absent"], [[lifetime, lifetime, pro], "Pro"], [[...grants, pro], "Pro"]
  ] as const) {
    const input = { policy, expired, grants: [...items] };
    const start = performance.now();
    const first = await evaluate(dir, input);
    max = Math.max(max, performance.now() - start);
    expect(first?.grants).toEqual(items.filter(g => g.membership !== expired));
    const second = await evaluate(dir, { ...input, grants: first?.grants });
    expect(second).toEqual(first);
  }
  expect(max).toBeLessThan(2_000);
  console.log("9 Lean cases plus repeat expiry, worst first call", Math.ceil(max), "ms");
});

test("bad input, missing proof, real process timeout, version and executable mismatch fail closed", async () => {
  const input = { policy, expired: "Pro", grants };
  expect(await evaluate(dir, { ...input, policy: "unreviewed" })).toBeNull();
  expect(await evaluate(dir, { ...input, grants: Array(65).fill(pro) })).toBeNull();
  expect(await evaluate(dir, { ...input, expired: "" })).toBeNull();
  expect(await evaluate(dir, { ...input, code: "anything" })).toBeNull();
  expect(await evaluate(join(root, "missing"), input)).toBeNull();
  expect(await evaluate(dir, input, 1)).toBeNull();
  for (const bad of ["{}", "invalid json", JSON.stringify({ ...input, policy: "unreviewed" }),
    JSON.stringify({ ...input, grants: Array(65).fill(pro) }), "x".repeat(33000)]) {
    expect(() => execFileSync(exe, { input: bad + "\n", stdio: "pipe", timeout: 2000 })).toThrow();
  }
  const corrupt = join(root, "bad", "proof");
  await mkdir(corrupt, { recursive: true });
  await writeFile(join(corrupt, "manifest.json"), await readFile(join(dir, "proof", "manifest.json")));
  await writeFile(join(corrupt, binaryName), "corrupt");
  expect(await evaluate(join(root, "bad"), input)).toBeNull();
});

test("verification endpoint identifies the exact policy, properties and limited scope", async () => {
  const pair = await testPreview();
  try {
    const status = await (await fetch(pair.api + "/api/verification")).json();
    expect(status).toMatchObject({ available: true, policy, version: pair.version });
    expect(status.scope).toContain("one user");
    expect((await (await fetch(pair.api + "/api/verification?policy=arbitrary")).json()).available).toBe(false);
  } finally { await pair.stop(); }
});
