import {execFile} from "node:child_process";
import {certificate} from "./shared/certificate.ts";
import type {Receipt} from "./shared/evidence.ts";
import {digest} from "./proof.ts";

// Called only on the locally generated receipt. There is no API accepting
// Lean, provider source, tactic strings, paths or proof text.
export async function certify(receipt:Receipt):Promise<Receipt|null>{
  try{
    const {code,statements}=certificate(receipt);
    if(!statements.length||Buffer.byteLength(code)>160000)return null;
    const names=statements.map(s=>s.name);
    const report=await new Promise<string>((resolve,reject)=>{
      const child=execFile("lean",["--stdin"],{
        timeout:12000,maxBuffer:1024*128,windowsHide:true,
        env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP}
      },(err,text)=>err?reject(err):resolve(text));
      child.stdin?.on("error",reject);
      child.stdin?.end("import Std\n"+code);
    });
    if(/sorryAx|error:|warning:/i.test(report))return null;
    const checks=[...report.matchAll(/'DocumentProof\.(\w+)' (?:does not depend on any axioms|depends on axioms: \[([^\]]*)\])/g)];
    const allowed=new Set(["propext","Classical.choice","Quot.sound"]);
    if(checks.length!==names.length||checks.some((match,i)=>match[1]!==names[i]||
      match[2]?.split(",").some(a=>!allowed.has(a.trim()))))return null;
    return {...receipt,proof:{names,sha256:digest(code)}};
  }catch{return null;}
}
