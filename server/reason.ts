import {execFile} from "node:child_process";
import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {z} from "zod";
import {digest} from "./proof.ts";
import {certify} from "./certify.ts";
import {arithmetic,assignments,checkerInput,policyModel,thresholds,type CheckerInput,type PolicyModel} from "./shared/policy.ts";
import {logicSource, matchesReport,report,theorems,type Receipt} from "./shared/evidence.ts";

export const reasonBinary=process.platform==="win32"?"reason.exe":"reason";
const seal=z.strictObject({source:z.literal(logicSource),binary:z.string().regex(/^[0-9a-f]{64}$/),
  files:z.array(z.string()).length(4),theorems:z.array(z.string())});

async function inspectBuild(dir:string){
  const root=join(dir,"proof");
  const info=seal.parse(JSON.parse(await readFile(join(root,"reason.json"),"utf8")));
  const file=join(root,reasonBinary);
  if(digest(JSON.stringify(info.files))!==logicSource || digest(await readFile(file))!==info.binary ||
      JSON.stringify(info.theorems)!==JSON.stringify(theorems)) throw Error("Checker mismatch");
  return {file,logic:info.files[2]};
}

// Batch support for local cross-checks. The HTTP endpoint permits one model.
async function execute(file:string,policies:CheckerInput[],timeout:number) {
  const input=JSON.stringify(policies);
  if(timeout<1||timeout>15000||policies.length<1||policies.length>64||Buffer.byteLength(input)>262144)
    throw Error("Review size limit");
  const text=await new Promise<string>((resolve,reject)=>{
    const child=execFile(file,[],{timeout,maxBuffer:512*1024,windowsHide:true,
      env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP}},
      (error,data)=>error?reject(error):resolve(data));
    child.stdin?.on("error",reject);
    child.stdin?.end(input);
  });
  const results=z.array(report).length(policies.length).parse(JSON.parse(text));
  if(results.some((r,i)=>!matchesReport(policies[i],r))) throw Error("Inconsistent proof evidence");
  return results;
}

export async function checkMany(models:CheckerInput[],dir:string){
  const build=await inspectBuild(dir);
  return execute(build.file,models,15000);
}

export async function checkPolicy(model:PolicyModel,dir:string,timeout=2000):Promise<Receipt|null>{
  try{
    const input=checkerInput(model);
    const build=await inspectBuild(dir);
    const [answer]=await execute(build.file,[input],timeout);
    return {answer,source:logicSource,modelId:digest(JSON.stringify(policyModel.parse(model))),input,logic:build.logic,
      numeric:arithmetic(model),fields:assignments(model),actions:model.actions,ranges:thresholds(model)};
  }catch{return null;}
}

// Use only the fixed kernel sources and bounded integers. Labels and user
// text are data in the interface and cannot enter the executable source.
export async function reasonRequest(raw:unknown,dir:string){
  const request=z.union([z.strictObject({confirmed:z.literal(true),model:policyModel}),
    z.strictObject({mode:z.literal("hypothetical"),model:policyModel}).refine(({model})=>
      model.given.every(lit=>Math.abs(lit)<=model.facts.length)&&(!model.ask||Math.abs(model.ask)>model.facts.length))]).safeParse(raw);
  if(!request.success||request.data.model.unresolved.length)
    return Response.json({error:"Review the conditions and confirm all material clauses."},{status:400});
  const native=await checkPolicy(request.data.model,dir);
  const receipt=native&&"mode" in request.data?await certify(native):native;
  return receipt ? Response.json(receipt) :
    Response.json({error:"No verified result. The local Lean checker could not complete this review."},{status:503});
}
