import { execFileSync } from "node:child_process";
import { resolve, join } from "node:path";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

export const base = resolve(".preview");
export const privateDir = resolve("private", "local");
export const revision = () => execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
export const isVersion = (id: string) => typeof id === "string" && /^[a-z\d][a-z\d-]{0,63}$/.test(id);
export function release(root: string, version: string) {
  if (!isVersion(version)) throw Error("Invalid build ID");
  return join(root, "builds", version);
}

export function portableFile(root:string, id:string) {
  if (!isVersion(id)) throw Error("Invalid build ID");
  return join(root,"portable",id,"Asterisk.html");
}

export function versions(root: string) {
  const state: { current: string; previous?: string } =
    JSON.parse(readFileSync(join(root, "active.json"), "utf8"));
  if (!isVersion(state.current) || (state.previous && !isVersion(state.previous))) throw Error("Invalid release");
  return state;
}

// One atomic pointer selects both halves of the release. Existing URLs stay immutable.
export function activate(root: string, id: string) {
  const active = join(root, "active.json");
  const before = existsSync(active) ? versions(root) : undefined;
  const current = id === "rollback" ? before?.previous : id;
  if (!current || !existsSync(join(release(root, current), "web", "index.html")) ||
      !existsSync(join(release(root, current), "server", "api.ts"))) throw Error("No complete build for this revision");
  if (current === before?.current) return;
  const next = active + randomUUID();
  writeFileSync(next, JSON.stringify({ current, previous: before?.current }));
  renameSync(next, active);
}
