import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import type { Environment } from "./api.ts";

const note = z.string().trim().min(1).max(1500);
const feedback = z.strictObject({
  scenario: z.enum(["membership", "graduation", "string", "bilt", "peri", "netlify", "vert", "gallery"]),
  severity: z.enum(["minor", "major", "blocking"]),
  steps: note, expected: note
});

export async function saveFeedback(request: Request, env: Environment) {
  const parsed = feedback.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Complete the fields before saving." }, { status: 400 });
  await mkdir(env.privateDir, { recursive: true });
  const record = { ...parsed.data, revision: env.version, savedAt: new Date().toISOString() };
  await appendFile(join(env.privateDir, "feedback.jsonl"), JSON.stringify(record) + "\n", { mode: 0o600 });
  return Response.json({ saved: true }, { status: 201 });
}
