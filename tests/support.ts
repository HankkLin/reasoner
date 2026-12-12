import { chromium, firefox, webkit } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { join, resolve } from "node:path";
import { mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { activate } from "../scripts/release.ts";
import { startPreview } from "../scripts/preview.ts";

export function openBrowser() {
  const channel = process.env.BROWSER_CHANNEL ?? "chrome";
  if (channel === "firefox") return firefox.launch();
  if (channel === "webkit") return webkit.launch();
  return chromium.launch({ channel });
}

export function testBuild(root: string, id: string) {
  execFileSync(process.execPath, ["scripts/build.ts", id], {
    env: { ...process.env, NODE_ENV: "production", TEST_BUILD_ROOT: root }
  });
}

export async function testPreview() {
  const root = resolve(".preview", "tests", randomUUID());
  const data = join(root, "private");
  const id = process.env.CANDIDATE_ID || "test-" + randomUUID();
  await mkdir(data, { recursive: true });
  if (process.env.CANDIDATE_ROOT) {
    const { cp } = await import("node:fs/promises");
    await cp(join(process.env.CANDIDATE_ROOT, "builds", id), join(root, "builds", id), { recursive: true });
  } else testBuild(root, id);
  activate(root, id);
  return { ...await startPreview(root, data, 0, 0), root, data };
}
