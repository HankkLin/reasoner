import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { digest } from "../server/proof.ts";
import { base, portableFile, release, revision } from "./release.ts";

const git = (...args:string[]) => execFileSync("git",args,{encoding:"utf8",windowsHide:true}).trim();

export function cleanRevision() {
  if (git("status","--porcelain","--untracked-files=normal"))
    throw Error("The release check compares a committed tree with its Git archive. Use npm test for work in progress.");
  return revision();
}

// Compare browser assets, the API sources and the exact native executable and
// manifest. Only Git's line ending conversion on TypeScript sources may differ.
export function fingerprints(dir:string) {
  const files:Record<string,string>={};
  for (const folder of ["web","server","proof"]) {
    for (const item of readdirSync(join(dir,folder),{recursive:true,withFileTypes:true})) {
      if (item.isDirectory()) continue;
      if (!item.isFile()) throw Error("Unexpected release entry");
      const path=join(item.parentPath,item.name);
      const key=relative(dir,path).split(sep).join("/");
      const bytes=readFileSync(path);
      files[key]=digest(key.endsWith(".ts")?bytes.toString("utf8").replaceAll("\r\n","\n"):bytes);
    }
  }
  return files;
}

export function checkIdentical(first:Record<string,string>, second:Record<string,string>) {
  const names=[...new Set([...Object.keys(first),...Object.keys(second)])].sort();
  const changed=names.filter(name=>first[name]!==second[name]);
  if (!names.length || changed.length) throw Error("Release builds differ: "+changed.join(", "));
  return digest(JSON.stringify(names.map(name=>[name,first[name]])));
}

// Vite sets NODE_ENV=production in its parent. The independent build needs
// the compiler and test runner as well as the four runtime packages.
export function snapshotEnvironment(parent:NodeJS.ProcessEnv) {
  const env={...parent};
  for (const key of Object.keys(env)) {
    if (/^(WHOP_|OPENAI_|VITE_|CANDIDATE_|TEST_BUILD_ROOT|NODE_PATH|NODE_ENV|npm_config_(omit|production|only)$)/i.test(key)) delete env[key];
  }
  return env;
}

export function snapshot(id:string) {
  const npm=process.env.npm_execpath;
  if (!npm || !existsSync(npm)) throw Error("Run through npm run release:check");
  const parent=existsSync("private/preflight-1211") ? resolve("private/preflight-1211") : base;
  mkdirSync(parent,{recursive:true});
  const work=mkdtempSync(join(parent,"rc-"));
  const archive=join(work,"source.tar");
  const copy=join(work,"source");
  mkdirSync(copy);
  const env=snapshotEnvironment(process.env);
  const opts={cwd:copy,env,stdio:"inherit" as const,timeout:900_000,windowsHide:true};
  git("archive","--format=tar","--output="+archive,id);
  execFileSync("tar",["-xf",archive],opts);
  if (existsSync(join(copy,"node_modules")) || existsSync(join(copy,"private")) || existsSync(join(copy,".preview")))
    throw Error("Clean snapshot contains local state");
  console.log("Checking isolated snapshot",id,work);
  const before=digest(readFileSync(join(copy,"package-lock.json")));
  execFileSync(process.execPath,[npm,"ci","--offline","--include=dev","--ignore-scripts","--no-audit","--no-fund"],opts);
  if (before!==digest(readFileSync(join(copy,"package-lock.json"))) ||
    !existsSync(join(copy,"node_modules","typescript","bin","tsc")) ||
    !existsSync(join(copy,"node_modules","vitest","vitest.mjs")) ||
    realpathSync(join(copy,"node_modules"))===realpathSync("node_modules"))
    throw Error("The snapshot did not retain an independent locked install");
  console.log("PASS isolated offline npm ci",before.slice(0,12));
  return {copy,work,opts};
}

export async function reproduce(id:string,original:string,target:"m14"|"m15"|"m24") {
  if (cleanRevision()!==id) throw Error("Candidate changed while testing");
  const {copy,work,opts}=snapshot(id);
  execFileSync(process.execPath,["scripts/gates.ts",id,target],{...opts,timeout:1_500_000});
  const other=release(join(copy,".preview","snapshot"),id);
  const files=fingerprints(original);
  const sha256=checkIdentical(files,fingerprints(other));
  const htmlHash=(dir:string)=>digest(readFileSync(portableFile(dirname(dirname(dir)),id)));
  const portableSha256=htmlHash(original);
  if (portableSha256!==htmlHash(other)) throw Error("Standalone HTML differs between builds");
  console.log("PASS matching standalone HTML",id,portableSha256);
  if (cleanRevision()!==id) throw Error("Candidate changed during clean build");
  writeFileSync(join(work,"verified.json"),JSON.stringify({id,target,sha256,portableSha256,files},null,2));
  console.log("PASS fresh snapshot, repeated cumulative gates and matching build",id,sha256);
}
