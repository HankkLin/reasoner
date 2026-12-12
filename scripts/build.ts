import { build } from "vite";
import react from "@vitejs/plugin-react";
import { cp, mkdir, rename, readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { base, release, revision } from "./release.ts";
import { compileProof } from "./lean.ts";
import { compileReason } from "./reason.ts";

export function viteOptions(version: string) {
  return {
    configFile: false as const,
    root: resolve("client"),
    envDir: false as const,
    plugins: [react()],
    define: { __REVISION__: JSON.stringify(version), __PORTABLE__: "false" }
  };
}

export async function checkBundle(web: string) {
  for (const name of await readdir(web, { recursive: true })) {
    if (!/\.(?:js|css|html|md)$/.test(name)) continue;
    const src = await readFile(join(web, name), "utf8");
    if (/WHOP_\w+|Authorization:\s*Bearer |BEGIN [\w ]*PRIVATE KEY|gh[pousr]_\w{32}|sk-[\w-]{28,}|[A-Z]:[\\/]+Users[\\/]|private[\\/]preflight/i.test(src))
      throw Error("Review potential private material in " + name);
  }
}

export async function buildRelease(root: string, id: string) {
  const dir = release(root, id);
  const stage = dir + "-" + randomUUID();
  const web = join(stage, "web");
  await mkdir(stage, { recursive: true });
  await build({ ...viteOptions(id), base: "./", build: {
    outDir: web, emptyOutDir: false, sourcemap: false, license: {fileName:"third-party.md"}
  } });
  await checkBundle(web);
  await cp(resolve("server"), join(stage, "server"), { recursive: true });
  await compileProof(stage);
  await compileReason(stage);
  // A Windows file indexer can briefly hold the freshly written directory.
  for (let attempt = 0; ; attempt++) {
    try {
      await rename(stage, dir);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EPERM" || attempt === 5) throw error;
      await delay(40 * 2 ** attempt);
    }
  }
  console.log("PASS production build and bundle review", id);
  return dir;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await buildRelease(process.env.TEST_BUILD_ROOT || base, process.argv[2] ?? revision());
}
