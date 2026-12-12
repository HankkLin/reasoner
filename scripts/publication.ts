import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { base, versions, release } from "./release.ts";
import { fingerprints, checkIdentical } from "./reproduce.ts";
import { verification } from "../server/proof.ts";
import { offlineDemo } from "../tests/offline.ts";

const git=(...args:string[])=>execFileSync("git",args,{encoding:"utf8",timeout:30_000,windowsHide:true}).trim();

export function checkRefs(expected:string, remote:string, tag:"m14"|"m15"="m14") {
  const refs=new Map(remote.split(/\r?\n/).map(row=>{
    const [hash,ref]=row.split(/\s+/);
    return [ref,hash] as const;
  }));
  if (!/^[a-f0-9]{40}$/.test(expected) || refs.get("refs/tags/"+tag)!==expected ||
      refs.get("refs/heads/main")!==expected) throw Error("Release tag and default branch do not match");
}

async function verifyPublication() {
  const tag="m15";
  const expected=git("rev-parse","refs/tags/"+tag+"^{commit}");
  checkRefs(expected,git("ls-remote","origin","refs/heads/main","refs/tags/"+tag),tag);
  if (git("rev-parse","refs/heads/main")!==expected || versions(base).current!==expected)
    throw Error("Local main or active preview differs from "+tag);
  const directory=release(base,expected);
  const source=await verification(directory,null);
  if (!source.available) throw Error("Release proof is unavailable");
  for (const port of [4173,4174]) {
    const url="http://127.0.0.1:"+port;
    const get=async (path:string)=>(await fetch(url+path,{signal:AbortSignal.timeout(5000)})).json();
    const health=await get("/api/health");
    const proof=await get("/api/verification");
    if (!health.ok || health.version!==expected || proof.version!==expected || !proof.available ||
      proof.source!==source.source || proof.policy!==source.policy) throw Error("Health or proof mismatch at "+port);
  }
  const receipt=await offlineDemo("http://127.0.0.1:4173",expected);
  console.log("PASS published tag, main, both stable ports, proof and offline pitch",receipt);
}

// Check what will actually be activated against a freshly tested candidate.
export function checkStaged(id:string,candidate:string) {
  const result=checkIdentical(fingerprints(candidate),fingerprints(release(base,id)));
  console.log("PASS staged release matches the tested build",id,result);
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await verifyPublication();
