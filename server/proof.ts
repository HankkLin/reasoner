import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

export const policy = "membership-only-v1";
export const proofSource = "02163b1d9435b3a6d628f1797a45e763891ed34a5219590375472ce550c03fcd";
export const binaryName = process.platform === "win32" ? "revoke.exe" : "revoke";
export const properties = ["preservesSharedBenefit", "revokeIdempotent"] as const;
export const scope = "For one user, removing an expired membership preserves benefits granted by another membership. Repeating that removal changes nothing. The proof assumes accurate grants and expiry events. It does not check billing, a live account, or the wording of a guarantee.";

export const identifier = z.string().min(1).max(64).regex(/^[^\x00-\x1f\x7f]+$/)
  .refine(s => s.trim() === s && s.isWellFormed());
export const grant = z.strictObject({ membership: identifier, benefit: identifier });
export type Grant = z.infer<typeof grant>;
const payload = z.strictObject({ policy: z.literal(policy), grants: z.array(grant).max(64) });
const input = payload.extend({ expired: identifier });
const manifest = z.object({
  policy: z.literal(policy), source: z.literal(proofSource), binary: z.string().regex(/^[0-9a-f]{64}$/),
  theorems: z.tuple([z.literal(properties[0]), z.literal(properties[1])])
});
export const digest = (data: Buffer | string) => createHash("sha256").update(data).digest("hex");

function runFixedProgram(path: string, json: string, timeout: number): Promise<string> {
  return new Promise((resolve, reject) => {
    // No arguments, shell, network client, user code or account credentials.
    const child = execFile(path, [], {
      timeout, maxBuffer: 65536, windowsHide: true,
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP }
    }, (err, output) => err ? reject(err) : resolve(output));
    child.stdin?.on("error", reject);
    child.stdin?.end(json);
  });
}

export async function evaluate(releaseDir: string, data: unknown, timeout = 1800) {
  const parsed = input.safeParse(data);
  if (!parsed.success || timeout < 1 || timeout > 2000) return null;
  const json = JSON.stringify(parsed.data);
  if (Buffer.byteLength(json) > 32768) return null;
  try {
    const dir = join(releaseDir, "proof");
    const meta = manifest.parse(JSON.parse(await readFile(join(dir, "manifest.json"), "utf8")));
    const executable = join(dir, binaryName);
    if (digest(await readFile(executable)) !== meta.binary) return null;
    const output = await runFixedProgram(executable, json, timeout);
    const result = payload.parse(JSON.parse(output));
    const expected = parsed.data.grants.filter(g => g.membership !== parsed.data.expired);
    if (JSON.stringify(result.grants) !== JSON.stringify(expected)) return null;
    return { ...result, source: meta.source };
  } catch {
    return null;
  }
}

export async function verification(releaseDir: string, requested: string | null) {
  const ready = (requested === null || requested === policy) &&
    await evaluate(releaseDir, { policy, grants: [], expired: "check" });
  return { available: !!ready, policy, scope, properties: ready ? properties : [], source: ready ? proofSource : null };
}
