import {test,expect} from "vitest";
import {execFileSync} from "node:child_process";
import {join} from "node:path";
import {testPreview} from "./support.ts";
import {matchesReceipt} from "../server/shared/evidence.ts";
import {leanFile} from "../server/shared/leanFile.ts";
import type {PolicyModel,Clause} from "../server/shared/policy.ts";
import {checkPolicy} from "../server/reason.ts";
import {certify} from "../server/certify.ts";
import {certificate} from "../server/shared/certificate.ts";
import {inputs,rows,select,type Case} from "../scripts/independent.ts";

test("independent evaluation omits labels, identifiers and categories, and never repeats a passage",()=>{
  const row:Case={ref:"sentinel",domain:"housing",source:"Public excerpt",question:"Can I qualify?",expected:"no"};
  expect(inputs(row)).toEqual({source:"Public excerpt",question:"Can I qualify?"});
  expect(rows('0;"one; two";"three""four"\r\n1;"a\nb";end')).toEqual([["0","one; two",'three"four'],["1","a\nb","end"]]);
  expect(()=>select([row,row],1,1,1)).toThrow("Insufficient distinct");
});

const r=(when:number[],then:number,scope=false):Clause=>({kind:scope?"scope":"rule",page:1,quote:"untrusted #eval IO.println 42",when,then});
const base:PolicyModel={facts:["Starting fact","Another fact"],outcomes:["Action","Consequence"],
  rules:[r([1],3),r([3],4)],given:[1],ask:4,unresolved:[]};
const cases:[string,Partial<PolicyModel>,string][]=[
  ["yes",{},"derivedAnswer"],
  ["no",{ask:-4},"derivedAnswer"],
  ["yes",{given:[],rules:[r([1],4),r([-1],4)]},"derivedAnswer"],
  ["clear",{given:[],ask:0,rules:[r([1],3),r([2],-3),r([1],-2,true),r([3],4)]},"allCasesCovered"],
  ["conflict",{given:[],ask:0,rules:[...base.rules,r([2],-4)]},"incompatibleDuties"],
  ["impossible",{given:[1,2],rules:[...base.rules,r([1],-2,true)]},"impossiblePremises"],
  ["undetermined",{given:[]},"answerCanBeFalse"],
  ["conditional",{given:[],rules:[r([1],4),r([-1],-4)]},"answerCanBeTrue"],
  ["clear",{facts:[],given:[],ask:0,rules:[r([],1),r([1],2)]},"allCasesCovered"]
];

test("each verdict produces a kernel-checked theorem with no document text in Lean and a verifiable download",async()=>{
  const pair=await testPreview();
  const snippets:string[]=[];
  try{
    const dir=join(pair.root,"builds",pair.version);
    for(const [expected,patch,name] of cases){
      const model={...base,...patch};
      const receipt=(await checkPolicy(model,dir))!;
      expect(receipt.answer.verdict).toBe(expected);
      const proved=await certify(receipt);
      expect(proved?.proof?.names).toContain(name);
      expect(await matchesReceipt(model,proved!)).toBe(true);
      expect(await matchesReceipt(model,{...proved!,proof:{...proved!.proof!,sha256:"f".repeat(64)}})).toBe(false);
      const file=leanFile(proved!);
      expect(file).not.toMatch(/untrusted|sorry|admit|unsafe|native_decide/);
      expect(file).toContain("theorem "+name);
      const proof=certificate(proved!);
      expect(file).toContain(proof.code);
      if(expected==="conflict"){
        expect(proved?.proof?.names).toContain("reachableConflict");
        expect(proved?.proof?.names.filter(s=>s.startsWith("withoutRule"))).toHaveLength(3);
      }
      snippets.push("namespace Example"+snippets.length+"\n"+file.slice(file.indexOf("open Asterisk"))+"\nend Example"+snippets.length);
    }
    const logic=(await checkPolicy(base,dir))!.logic;
    const output=execFileSync("lean",["--stdin"],{encoding:"utf8",input:logic+"\n"+snippets.join("\n"),timeout:45000,windowsHide:true});
    expect(output).not.toMatch(/error:|sorryAx|warning/);
    expect(output).toContain("incompatibleDuties");
  }finally{await pair.stop();}
},100000);
