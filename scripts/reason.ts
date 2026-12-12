import {execFileSync} from "node:child_process";
import {mkdir,readFile,writeFile,copyFile} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import {resolve,join,basename} from "node:path";
import {auditLean} from "./lean.ts";
import {digest} from "../server/proof.ts";
import {checkMany,reasonBinary} from "../server/reason.ts";
import {logicSource,logicText,theorems} from "../server/shared/evidence.ts";

const sources=["lean-toolchain","formal/reason/lakefile.lean","formal/reason/Logic.lean","formal/reason/Main.lean"];
export async function compileReason(destination:string) {
  const cwd=resolve(".preview","formal",randomUUID());
  await mkdir(cwd,{recursive:true});
  const files=await Promise.all(sources.map(async path=>{
    const source=(await readFile(path,"utf8")).replaceAll("\r\n","\n").trimEnd();
    if(path.endsWith(".lean")) auditLean(source);
    await writeFile(join(cwd,basename(path)),source+"\n");
    return source;
  }));
  const source=digest(JSON.stringify(files));
  if(digest(files[2])!==logicText) throw Error("Inspect and pin Logic.lean "+digest(files[2]));
  if(source!==logicSource) throw Error("Inspect changed reasoning source before pinning "+source);
  const options={cwd,encoding:"utf8" as const,timeout:90000,windowsHide:true};
  if(!execFileSync("lean",["--version"],options).includes("version "+files[0].split(":v")[1]+","))
    throw Error("Unexpected Lean toolchain");
  const checks=execFileSync("lean",["Logic.lean"],options);
  if(/warning|error:|sorryAx/i.test(checks)) throw Error(checks);
  for(const name of theorems) {
    const line=checks.split(/\r?\n/).find(s=>s.startsWith("'Asterisk."+name+"' "));
    const axioms=line?.match(/depends on axioms: \[(.*)\]/)?.[1].split(", ");
    if(!line||(!line.includes("does not depend on any axioms") &&
        !axioms?.every(a=>["propext","Quot.sound","Classical.choice"].includes(a)))) throw Error("Audit failed for "+name);
    console.log("PASS",line);
  }
  try{execFileSync("lake",["build"],options);}
  catch(error){console.error((error as {stdout:string}).stdout); throw error;}
  const out=join(destination,"proof");
  await mkdir(out,{recursive:true});
  const path=join(out,reasonBinary);
  await copyFile(join(cwd,".lake","build","bin",reasonBinary),path);
  const binary=digest(await readFile(path));
  await writeFile(join(out,"reason.json"),JSON.stringify({source,binary,theorems,files}));
  const [probe]=await checkMany([{facts:0,outcomes:1,given:[],ask:1,rules:[
    {id:1,when:[],then:1,scope:false}
  ]}],destination);
  if(probe.verdict!=="yes"||probe.steps[0]!==1)throw Error("Reasoning probe failed");
  console.log("PASS checked policy evaluator",source.slice(0,12));
}
