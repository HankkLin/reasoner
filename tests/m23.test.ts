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
import {readProposal} from "../server/shared/translation.ts";
import {inputs,rows,select,type Case} from "../scripts/independent.ts";

test("independent evaluation omits labels, identifiers and categories, and never repeats a passage",()=>{
  const row:Case={ref:"sentinel",domain:"housing",source:"Public excerpt",question:"Can I qualify?",expected:"no"};
  expect(inputs(row)).toEqual({source:"Public excerpt",question:"Can I qualify?"});
  expect(rows('0;"one; two";"three""four"\r\n1;"a\nb";end')).toEqual([["0","one; two",'three"four'],["1","a\nb","end"]]);
  expect(()=>select([row,row],[1],1)).toThrow("Insufficient distinct");
});

test("a smaller reserve leaves the original two panels unchanged and omits every used passage",()=>{
  const rows:Case[]=[];
  for(const domain of ["housing","work","education","international benefits","US programs","regulation"]){
    for(const expected of (domain==="regulation"?["conflict","clear"]:["yes","no"]) as Case["expected"][]){
      for(let i=0;i<8;i++){
        const ref=String(rows.length);
        const source=domain==="regulation"?"first"+ref+"\n\nsecond"+ref:"snippet"+ref;
        rows.push({domain,ref,source,expected,question:domain==="regulation"?"":"Am I covered?"});
      }
    }
  }
  const original=select(rows,[3,3],2);
  const extended=select(rows,[3,3,2],2);
  expect(extended.slice(0,2)).toEqual(original);
  expect(extended.map(a=>a.length)).toEqual([34,34,24]);
  expect(new Set(extended.flat().map(r=>r.ref)).size).toBe(92);
  const reserve=["residency","vehicles","tax credit appeals","business accounting","personal income"];
  for(const domain of reserve)for(const expected of ["yes","no"] as const){
    for(let i=0;i<3;i++){
      const ref=String(rows.length);
      rows.push({domain,ref,source:"new"+ref,expected,question:"Is this covered?"});
    }
  }
  const next=select(rows,[3,3,2],2,3);
  expect(next.slice(0,3)).toEqual(extended);
  expect(next[3].filter(r=>reserve.includes(r.domain))).toHaveLength(30);
  expect(new Set(next.flat().map(r=>r.ref)).size).toBe(126);
});

const makeThresholds=(hi=18,value:number|null=null)=>{
  const a="Customers aged 16 or over must be admitted.";
  const b="Customers under "+hi+" must be refused admission.";
  const input={pages:[{page:1,text:a+" "+b}],question:value===null?"":"I am "+value+". Will I be admitted?"};
  const draft={facts:[{id:"adult",label:"Age is at least 16"},{id:"limit",label:"Age is at least "+hi}],
    outcomes:[{id:"admit",label:"Admit the customer"}],
    rules:[{kind:"rule",when:["adult"],then:"admit",page:1,quote:a},
      {kind:"rule",when:["!limit"],then:"!admit",page:1,quote:b}],
    given:[],ask:input.question?"admit":"",assumptions:[],unresolved:[],
    measures:[{label:"Age in whole years",value,cuts:[{id:"adult",minimum:16},{id:"limit",minimum:hi}]}]};
  return {input,draft};
};

test("age thresholds are ordered by arithmetic and checked for every whole value",async()=>{
  const pair=await testPreview();
  try{
    const run=async(hi:number,value:number|null=null)=>{
      const {input,draft}=makeThresholds(hi,value);
      const model=readProposal(input,draft).model;
      const native=await checkPolicy(model,join(pair.root,"builds",pair.version));
      const result=await certify(native!);
      expect(result?.proof?.names).toContain("everyValue1");
      expect(await matchesReceipt(model,result!)).toBe(true);
      expect(leanFile(result!)).toContain("by omega");
      return result!;
    };
    const overlapping=await run(18);
    expect(overlapping.answer.verdict).toBe("conflict");
    expect(overlapping.proof!.names).toContain("conflictThroughoutRange");
    const nonOverlapping=await run(14);
    expect(nonOverlapping.answer.verdict).toBe("clear");
    expect(nonOverlapping.proof!.names).toContain("compliantAtEveryValue");
    expect((await run(18,19)).answer.verdict).toBe("yes");
    expect((await run(18,15)).answer.verdict).toBe("no");
    expect((await run(14,15)).answer.verdict).toBe("undetermined");
    const {input,draft}=makeThresholds(18,19);
    draft.measures[0].value=11;
    expect(()=>readProposal(input,draft)).toThrow();
    draft.measures[0].value=19;
    draft.measures[0].cuts[0].minimum=99;
    expect(()=>readProposal(input,draft)).toThrow();
  }finally{await pair.stop();}
},60000);

const r=(when:number[],then:number,scope=false):Clause=>({kind:scope?"scope":"rule",page:1,quote:"untrusted #eval IO.println 42",when,then});
const base:PolicyModel={facts:["Starting fact","Another fact"],outcomes:["Action","Consequence"],
  rules:[r([1],3),r([3],4)],given:[1],ask:4,unresolved:[]};

test("overlapping duties can be compatible without being equivalent",async()=>{
  const pair=await testPreview();
  try{
    const one=async(rules:Clause[])=>{
      const model={...base,rules,given:[],ask:0};
      const native=(await checkPolicy(model,join(pair.root,"builds",pair.version)))!;
      const receipt=(await certify(native))!;
      expect(receipt.answer.verdict).toBe("clear");
      return receipt.proof!.names;
    };
    const both=["jointChoice1And2","ifExclusive1And2"];
    expect(await one([r([1],3),r([1],4)])).toEqual(expect.arrayContaining(["rule1AllowsWhat2Forbids","rule2AllowsWhat1Forbids",...both]));
    expect(await one([r([],3),r([],4)])).toEqual(expect.arrayContaining(both));
    expect(await one([r([1,2],3),r([2,1],4),r([1],-2,true)])).not.toContain("ifExclusive1And2");
    expect(await one([r([1],3),r([1],-4)])).not.toContain("ifExclusive1And2");
    expect(await one([r([1],3),r([1,2],3)])).toEqual(expect.arrayContaining(["rule1Implies2","rule2AllowsWhat1Forbids"]));
    expect(await one([r([1],3),r([2],4)])).toEqual(["reachableCase","allCasesCovered"]);
  }finally{await pair.stop();}
},30000);

test("whole-number limits and question values accept written numbers without inventing a count",async()=>{
  const quote="Guests may stay for up to three consecutive nights.";
  const input={pages:[{page:1,text:quote}],question:"May my guest stay for four consecutive nights?"};
  const draft={task:"decision",facts:[{id:"long",label:"At least four consecutive nights"}],
    outcomes:[{id:"stay",label:"This stay is permitted"}],
    rules:[{kind:"rule",when:["long"],then:"!stay",page:1,quote}],
    measures:[{label:"Consecutive nights",value:4,cuts:[{id:"long",minimum:4}]}],
    given:[],ask:"stay",assumptions:[],unresolved:[]};
  const {model}=readProposal(input,draft);
  expect(model.given).toEqual([1]);
  expect(()=>readProposal({...input,question:"May my guest stay for fourteen nights?"},draft)).toThrow("Missing user measurement");
  expect(()=>readProposal({...input,question:"May my guest stay for four hundred nights?"},draft)).toThrow("Missing user measurement");
  const numeric={...input,question:"May my guest stay for 4 nights?"};
  const wrong=structuredClone(draft);
  wrong.measures[0].cuts[0].minimum=5;
  expect(()=>readProposal(numeric,wrong)).toThrow("Threshold lacks a cited bound");
  const pair=await testPreview();
  try{
    const receipt=await certify((await checkPolicy(model,join(pair.root,"builds",pair.version)))!);
    expect(receipt?.answer.verdict).toBe("no");
    expect(receipt?.proof?.names).toContain("everyValue1");
    expect(await matchesReceipt(model,receipt!)).toBe(true);
  }finally{await pair.stop();}
},30000);

test("a duty to do the impossible has a reachable conflict while an explicit exception remains feasible",async()=>{
  const pair=await testPreview();
  try{
    const terms=["Deliver by hand when hand delivery is possible.","Always deliver by hand."];
    const input={question:"",pages:[{page:1,text:terms.join(" ")}]};
    const draft={facts:[{id:"available",label:"Hand delivery is possible"}],
      outcomes:[{id:"deliver",label:"The parcel is delivered by hand"}],
      rules:terms.map((quote,i)=>({when:i?[]:["available"],then:"deliver",kind:"rule",page:1,quote})),
      feasibility:[{possible:"available",action:"deliver"}],given:[],ask:"",assumptions:[],unresolved:[]};
    const check=async(rules:typeof draft.rules)=>{
      const {model}=readProposal(input,{...draft,rules});
      const receipt=await certify((await checkPolicy(model,join(pair.root,"builds",pair.version)))!);
      expect(receipt?.answer.reachable).toBe(2);
      expect(await matchesReceipt(model,receipt!)).toBe(true);
      expect(receipt?.proof?.names).toContain("unavailableAction1");
      return receipt!.answer;
    };
    const conflict=await check(draft.rules);
    expect(conflict).toMatchObject({verdict:"conflict",core:[2],blocked:[0]});
    expect((await check(draft.rules.slice(0,1))).verdict).toBe("clear");
    for(const bad of [
      {rules:draft.rules.slice(1)},
      {feasibility:[{possible:"deliver",action:"available"}]},
      {feasibility:[{possible:"!available",action:"deliver"}]},
      {feasibility:[...draft.feasibility,...draft.feasibility]},
      {actions:[{required:"",occurs:"",allowed:"deliver"}]},
      {facts:[...draft.facts,{id:"other",label:"Another fact"}],feasibility:[{possible:"other",action:"deliver"}]}
    ])expect(()=>readProposal(input,{...draft,...bad})).toThrow();
  }finally{await pair.stop();}
},30000);

test("numeric requirements can differ in strictness or be incompatible, including at a common endpoint",async()=>{
  const pair=await testPreview();
  try{
    const run=async(mode:"notice"|"limit"|"mixed")=>{
      const notice=mode==="notice",input=mode==="mixed";
      const text=notice?["Request at least four days ahead.","Request at least two days ahead."]:
        input?["Above 15 percent, notify.","Above 10 percent, notify."]:["Availability must be above 98 percent.","Availability must be below 98 percent."];
      const terms=[{id:"high",label:"Higher threshold met"},{id:"low",label:"Lower threshold met"}];
      const draft={facts:input?terms:[],outcomes:input?[{id:"notify",label:"Notify"}]:terms,
        rules:[{kind:"rule",when:input?["high"]:[],then:input?"notify":"high",page:1,quote:text[0]},
          {kind:"rule",when:input?["low"]:[],then:input?"notify":notice?"low":"!low",page:1,quote:text[1]}],
        ranges:[{label:"Duration or percentage",cuts:[
          {id:"high",bound:notice?4:input?15:98,strict:!notice},{id:"low",bound:notice?2:input?10:98,strict:input}]}],
        given:[],ask:"",assumptions:[],unresolved:[]};
      const selection={pages:[{page:1,text:text.join(" ")}],question:""};
      if(mode==="limit"){
        draft.ranges[0].cuts[1].bound=99;
        expect(()=>readProposal(selection,draft)).toThrow();
        draft.ranges[0].cuts[1].bound=98;
      }
      const model=readProposal(selection,draft).model;
      const result=await certify((await checkPolicy(model,join(pair.root,"builds",pair.version)))!);
      expect(result?.proof?.names).toContain("orderedThreshold1_1");
      expect(result?.proof?.names).toContain("allIntervals1");
      expect(result?.proof?.names).toContain("separatingValue1_1");
      expect(await matchesReceipt(model,result!)).toBe(true);
      expect(await matchesReceipt(model,{...result!,ranges:[]})).toBe(false);
      expect(leanFile(result!)).toContain("subdivisions");
      return result!;
    };
    const notice=await run("notice");
    expect(notice.answer.verdict).toBe("clear");
    expect(certificate(notice).comparisons).toContainEqual({left:1,right:2,forward:true,backward:false});
    const limit=await run("limit");
    expect(limit.answer.verdict).toBe("conflict");
    expect(limit.proof?.names).toContain("noCommonAmount");
    const triggers=await run("mixed");
    expect(certificate(triggers).comparisons).toContainEqual({left:1,right:2,forward:false,backward:true});
  }finally{await pair.stop();}
},35000);

test("total witnesses and self-referential implications compile without class-search failures",async()=>{
  const pair=await testPreview();
  try{
    const dir=join(pair.root,"builds",pair.version);
    const loop:PolicyModel={facts:["Submitted"],outcomes:["Accept"],
      rules:[r([-2],2),r([2],-2)],given:[1],ask:0,unresolved:[]};
    const dense:PolicyModel={facts:["A","B","C"],outcomes:["D","X","Y","Z"],
      given:[2,1],ask:5,rules:[r([6],5),r([4],7),r([-4,1,7],6),r([5,-4,2,-7],5),r([],5),r([1],4),
        r([-1,-2],7),r([4,-6,2,7],6),r([7],5),r([-6,7,-2,-4,-1],-5)],unresolved:[]};
    for(const [model,expected] of [[loop,"conflict"],[dense,"yes"]] as const){
      const receipt=(await checkPolicy(model,dir))!;
      expect(receipt.answer.verdict).toBe(expected);
      const proof=await certify(receipt);
      expect.soft(proof?.proof?.names.length,expected).toBeGreaterThan(0);
      if(proof)expect(await matchesReceipt(model,proof)).toBe(true);
    }
  }finally{await pair.stop();}
},30000);

test("independent incompatible duties in the same or different circumstances get separate proofs",async()=>{
  const pair=await testPreview();
  try{
    for(const separate of [false,true]){
      const model:PolicyModel={facts:["Junior member"],outcomes:["Wear badge","Share email"],
        rules:[r([1],2),r([1],-2),r([separate?-1:1],3),r([separate?-1:1],-3)],given:[],ask:0,unresolved:[]};
      const proof=await certify((await checkPolicy(model,join(pair.root,"builds",pair.version)))!);
      expect(proof?.answer.verdict).toBe("conflict");
      expect(await matchesReceipt(model,proof!)).toBe(true);
      const {additional}=certificate(proof!);
      expect(additional).toHaveLength(1);
      const first=proof!.answer.core.join();
      expect([first,additional[0].rules.join()].sort()).toEqual(["1,2","3,4"]);
      expect(additional[0].values).toEqual([separate&&first==="1,2"?-1:1]);
      expect(leanFile(proof!)).toContain("theorem additionalConflict1");
      expect(proof?.proof?.names.filter(n=>n.startsWith("additionalConflict1Without"))).toHaveLength(2);
    }
  }finally{await pair.stop();}
},30000);

test("Lean proves sufficient combinations and the consequence of dropping each condition",async()=>{
  const pair=await testPreview();
  try{
    const example:PolicyModel={facts:["Has a pass","Registered in time","Lives nearby"],outcomes:["Entry is allowed"],
      rules:[r([1,2],4),r([-1],-4),r([-2],-4)],given:[],ask:4,unresolved:[]};
    async function proof(model:PolicyModel){
      const actual=await certify((await checkPolicy(model,join(pair.root,"builds",pair.version)))!);
      expect(actual?.proof).toBeDefined();
      expect(await matchesReceipt(model,actual!)).toBe(true);
      return certificate(actual!);
    }
    const both=await proof(example);
    expect(both.triggers).toMatchObject([{kind:"yes",values:[1,2]}]);
    const names=both.statements.map(s=>s.name);
    expect(names).toEqual(expect.arrayContaining(["togetherYes","togetherYesPossible","togetherYesDrop1","togetherYesDrop2"]));
    expect(names).not.toContain("togetherNo"); // each negative condition alone already suffices
    const definite=await proof({...example,given:[1,2,3]});
    expect(definite.triggers).toMatchObject([{kind:"yes",values:[1,2]}]);
    const conflict=await proof({...example,ask:0,rules:[r([1],4),r([2],-4)]});
    expect(conflict.triggers).toMatchObject([{kind:"conflict",values:[1,2]}]);
    expect(conflict.statements.map(s=>s.name)).toContain("conflictWhenever");
    const open=await proof({...example,rules:[r([1,2],4)]});
    expect(open.triggers).toMatchObject([{kind:"yes",values:[1,2]}]);
    const irrelevant=await proof({...example,outcomes:["Entry is allowed","Front door locked"],rules:[r([1,2],5)]});
    expect(irrelevant.triggers).toEqual([]);
  }finally{await pair.stop();}
},40000);

test("a single field cannot have two exact values, while two independent fields can",async()=>{
  const pair=await testPreview();
  try{
    const input={pages:[{page:1,text:"Enter 220 units. Enter 410 units."}],question:""};
    const draft={facts:[],outcomes:[{id:"first",label:"220 units"},{id:"second",label:"410 units"}],
      rules:["first","second"].map((then,i)=>({kind:"rule",when:[],then,page:1,quote:i?"Enter 410 units.":"Enter 220 units."})),
      given:[],ask:"",assumptions:[],unresolved:[],fields:[{label:"Final entry in units",options:[{id:"first",value:220},{id:"second",value:410}]}]};
    for(const same of [true,false]){
      const {model}=readProposal(input,same?draft:{...draft,fields:[]});
      const checked=(await checkPolicy(model,join(pair.root,"builds",pair.version)))!;
      const proof=await certify(checked);
      expect(proof?.answer.verdict).toBe(same?"conflict":"clear");
      expect(await matchesReceipt(model,proof!)).toBe(true);
      if(same){
        expect(proof?.answer.core).toEqual([1,2]);
        expect(proof?.proof?.names).toContain("noSingleValue");
        expect(leanFile(proof!)).toContain("x1 = 410");
      }
    }
    draft.fields[0].options[1].value=380;
    expect(()=>readProposal(input,draft)).toThrow();
  }finally{await pair.stop();}
},30000);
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

test("an action can happen voluntarily but a requirement conflicts with a prohibition",async()=>{
  const pair=await testPreview();
  try{
    const check=async(first:string,second:string,premise:string,conclusion:string)=>{
      const input={pages:[{page:1,text:first+" "+second}],question:""};
      const terms={need:"The station has a duty to send a reminder",send:"The station sends a reminder",may:"The station is allowed to send a reminder"};
      const draft={facts:[],outcomes:Object.entries(terms).map(([id,label])=>({id,label})),
        rules:[{kind:"rule",when:[],then:premise,quote:first,page:1},{kind:"rule",when:[],then:conclusion,quote:second,page:1}],
        actions:[{required:"need",occurs:"send",allowed:"may"}],given:[],ask:"",assumptions:[],unresolved:[]};
      expect(()=>readProposal(input,{...draft,actions:[{required:"send",occurs:"send",allowed:"may"}]})).toThrow();
      const {model}=readProposal(input,draft);
      expect(model.rules.slice(2).map(r=>[r.when[0],r.then])).toEqual([[1,2],[2,3]]);
      const receipt=await certify((await checkPolicy(model,join(pair.root,"builds",pair.version)))!);
      expect(await matchesReceipt(model,receipt!)).toBe(true);
      expect(await matchesReceipt(model,{...receipt!,actions:[]})).toBe(false);
      return receipt!;
    };
    const waiver=await check("The station has no duty to send a reminder.","The station will send it.","!need","send");
    expect(waiver.answer.verdict).toBe("clear");
    expect(waiver.proof?.names).toContain("voluntaryAction1");
    expect(leanFile(waiver)).toContain("theorem voluntaryAction1");
    // The selected example should actually trigger both provisions if
    // possible, not just choose voluntary action in an unrelated case.
    const conditions={facts:["Late request","Accepted address"],outcomes:["Reminder required","Reminder sent"],
      rules:[{when:[1],then:-3,kind:"rule",page:1,quote:"Late requests require no reminder."},
        {when:[2],then:4,kind:"rule",page:1,quote:"We send reminders to accepted addresses."},
        {when:[3],then:4,kind:"scope",page:1,quote:"We send reminders to accepted addresses."}],
      given:[],ask:0,unresolved:[],actions:[{required:3,occurs:4,allowed:0}]} satisfies PolicyModel;
    const checked=await checkPolicy(conditions,join(pair.root,"builds",pair.version));
    expect(certificate(checked!).statements.find(t=>t.name==="voluntaryAction1")?.values).toEqual([1,2,-3,4]);
    const option=await check("The station may send a reminder.","The station will not send it.","may","!send");
    expect(option.proof?.names).toContain("unusedPermission1");
    const conflict=await check("The station must send a reminder.","The station is forbidden to send it.","need","!may");
    expect(conflict.answer.verdict).toBe("conflict");
    expect(conflict.answer.core).toEqual([1,2]);
  }finally{await pair.stop()}
},30000);

test("the reasoning chain compares a stay only to a matching, cited night limit",async()=>{
  const {quantityReasoning}=await import("../client/quantityReasoning.ts");
  const {setQuantity}=await import("../server/shared/policy.ts");
  const pair=await testPreview();
  try{
    async function explain(model:PolicyModel){
      const receipt=await checkPolicy(model,join(pair.root,"builds",pair.version));
      expect(receipt).toBeTruthy();
      return quantityReasoning(model,receipt!);
    }
    const maple="No guest may stay more than three consecutive nights, even with written approval.";
    const plain:PolicyModel={facts:["Your guest would stay four nights."],outcomes:["This stay is allowed"],
      rules:[{kind:"rule",page:1,quote:maple,when:[1],then:-2}],given:[1],ask:2,unresolved:[]};
    const four=await explain(plain);
    expect(four?.steps.map(s=>s.kind)).toEqual(["fact","rule","exception","comparison"]);
    expect(four?.steps[2].body).toMatch(/written approval/i);
    expect(four?.steps.slice(1).map(s=>s.ids)).toEqual([[1],[1],[1]]);
    expect(four?.steps.at(-1)?.calculation).toEqual(["4 nights requested","3 nights at most","1 night over the limit"]);
    expect(four?.conclusion).toContain("even with written approval");
    const measured:PolicyModel={...plain,facts:["At least four consecutive nights"],
      measures:[{label:"Consecutive nights",value:4,cuts:[{id:1,minimum:4}]}]};
    expect(await explain(measured)).toEqual(four);
    expect(await explain(setQuantity(measured,0,3))).toBeUndefined();
    expect(await explain({...measured,facts:["Fewer than four consecutive nights"]})).toBeUndefined();
    expect(await explain({...measured,facts:["At least four days"]})).toBeUndefined();

    const weekly:PolicyModel={...plain,
      facts:["The proposed guest stay includes at least three nights in one policy week"],
      outcomes:["The guest may stay the proposed four consecutive nights in the same week"],
      measures:[{label:"Proposed overnight stay length within one Sunday-through-Saturday week (nights)",
        value:4,cuts:[{id:1,minimum:3}]}],
      rules:[{...plain.rules[0],page:15,
        quote:"Overnight guests may stay a maximum of two nights per week (Sunday through Saturday)."}]};
    const week=await explain(weekly);
    expect(week?.steps[1].body).toMatch(/Sunday through Saturday/);
    expect(week?.steps.at(-1)?.calculation).toEqual(["4 nights requested","2 nights at most","2 nights over the limit"]);
    expect(week?.steps.some(s=>s.kind==="exception")).toBe(false);
    for(const count of [1,2])expect(await explain(setQuantity(weekly,0,count))).toBeUndefined();
    expect((await explain(setQuantity(measured,0,6)))?.steps.at(-1)?.calculation?.[2]).toBe("3 nights over the limit");
    expect(await explain({...weekly,outcomes:["The guest may stay the proposed two consecutive nights in the same week"]})).toBeUndefined();

    for(const quote of [
      maple.replace("nights","days"),maple.replace("even with","unless there is"),
      "Guests may stay at least three consecutive nights.",
      "Guests may stay up to two nights per week unless approved."
    ])expect(await explain({...plain,rules:[{...plain.rules[0],quote}]})).toBeUndefined();
    expect(await explain({...weekly,measures:[{label:"Consecutive nights",value:4,cuts:[{id:1,minimum:3}]}]})).toBeUndefined();
    expect(await explain({...weekly,measures:[{...weekly.measures![0],cuts:[{id:1,minimum:4}]}]})).toBeUndefined();
    expect(await explain({...plain,ask:-2})).toBeUndefined();
    expect(await explain({...plain,facts:["Your stay is at least four nights."]})).toBeUndefined();
  }finally{await pair.stop();}
},30000);
