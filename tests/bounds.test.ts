import { expect, test } from "vitest";
import { policy, replay, type Event } from "../server/shared/entitlements.ts";
import type { Grant } from "../server/proof.ts";
import { analyzeDegree, type Requirement } from "../server/graduation.ts";
import { course, plan } from "./degree-cases.ts";
import { example } from "./member-cases.ts";

const purchases = ["Lifetime", "Gold", "Silver"];
const benefits = ["Workshop", "Studio", "Forum"];

// All merges preserving the lifecycle of each purchase. Gold is the target,
// Silver an independently expiring subscription. Lifetime can be removed.
function histories() {
  const orders: Event[][] = [];
  function merge(prefix:Event[], remaining:Event[][]) {
    if (remaining.every(row=>!row.length)) orders.push(prefix);
    for (const [i,row] of remaining.entries()) {
      if (row.length) merge([...prefix,row[0]], remaining.map((seq,j)=>i===j?seq.slice(1):seq));
    }
  }
  merge([], purchases.map((id,i)=>i
    ? [{id,type:"purchase"}, {id,type:"cancel"}, {id,type:"expire"}]
    : [{id,type:"purchase"}, {id,type:"remove"}]));
  return orders.flatMap(order=>[order,order.flatMap(e=>[e,e])]);
}

// Use the first date of each event and interval membership, independently
// of any previous grants. A purchase made after expiry is never retroactively
// affected. Duplicate deliveries don't move the original dates.
function intervals(events:Event[]) {
  const dates = purchases.map(id=>({
    bought:events.findIndex(e=>e.id===id && e.type==="purchase"),
    stopped:events.findIndex(e=>e.id===id && e.type==="cancel"),
    ended:events.findIndex(e=>e.id===id && (e.type==="remove" || e.type==="expire"))
  }));
  const expiry = dates[1].ended;
  return events.map((_,step)=>{
    let paid=0, nonrenewing=0, exposed=0;
    for (const [i,date] of dates.entries()) {
      if (date.bought>step || step>=date.ended) continue;
      paid |= 1<<i;
      if (date.stopped>=0 && date.stopped<=step) nonrenewing |= 1<<i;
      if (date.bought<expiry && expiry<=step) exposed |= 1<<i;
    }
    return {paid,nonrenewing,exposed};
  });
}

// One bit per ID, or one per (purchase, benefit) pair. Reject duplicates
// explicitly so an implementation cannot hide a repeated grant in a set.
function bits(names:string[], values:string[]) {
  let mask=0;
  for (const value of values) {
    const i=names.indexOf(value);
    if (i<0 || (mask & (1<<i))) throw Error("Unknown or duplicated name: "+value);
    mask |= 1<<i;
  }
  return mask;
}
function pairs(grants:Grant[]) {
  let mask=0;
  for (const g of grants) {
    const i=purchases.indexOf(g.membership), j=benefits.indexOf(g.benefit);
    const bit=1<<(3*i+j);
    if (i<0 || j<0 || (mask & bit)) throw Error("Unexpected grant: "+JSON.stringify(g));
    mask |= bit;
  }
  return mask;
}

test("three purchases and three benefits agree with independent intervals in every lifecycle ordering", ()=>{
  const cases=histories().map(events=>{
    for(const event of events) Object.freeze(event);
    return {events,expected:intervals(events)};
  });
  expect(cases).toHaveLength(1120);
  let historiesChecked=0, framesChecked=0, conflicts=0;
  // Each purchase grants one of seven nonempty subsets of three benefits.
  for(let a=1;a<=7;a++) for(let b=1;b<=7;b++) for(let c=1;c<=7;c++) {
    const sets=[a,b,c];
    const input=example("Lifetime","Gold");
    input.facts.products=purchases.map((id,i)=>({
      id, kind:i===0?"one-time":"subscription",
      benefits:benefits.filter((_,j)=>sets[i] & 1<<j)
    }));
    const grantsFor=Array.from({length:8},(_,paid)=>{
      let due=0, grants=0;
      for(let i=0;i<3;i++) if(paid & 1<<i) {
        due |= sets[i];
        grants |= sets[i]<<(3*i);
      }
      return {due,grants};
    });
    const goldColumns=b | b<<3 | b<<6;
    for (const action of ["associated",policy] as const) {
      input.rules.expiry=action;
      for (const {events,expected} of cases) {
        const trace=replay(input,events);
        if (!trace || trace.length!==events.length) throw Error("Incomplete replay");
        let previous=0, loss=false;
        for(let t=0;t<events.length;t++) {
          const {paid,nonrenewing,exposed}=expected[t];
          const owed=grantsFor[paid];
          const revoked=action==="associated" ? grantsFor[exposed].grants & goldColumns : 0;
          const grants=owed.grants & ~revoked;
          const available=grants | grants>>3 | grants>>6;
          const lost=owed.due & ~available;
          const frame=trace[t];
          if (frame.event.type!==events[t].type || frame.event.id!==events[t].id ||
              bits(purchases,frame.active)!==paid || bits(purchases,frame.nonrenewing)!==nonrenewing ||
              pairs(frame.grants)!==grants || pairs(frame.removed)!==(previous & ~grants) ||
              bits(benefits,frame.lost)!==lost)
            throw Error(JSON.stringify({sets,action,events,t,paid,nonrenewing,grants,lost,frame}));
          previous=grants;
          if(lost) loss=true;
          framesChecked++;
        }
        if(loss) {
          if(action===policy) throw Error("An active purchase lost access after repair");
          conflicts++;
        }
        historiesChecked++;
      }
    }
  }
  expect({historiesChecked,framesChecked,conflicts}).toEqual({
    historiesChecked:768320,framesChecked:9219840,conflicts:178200
  });
},90_000);

// Enumerate all complete assignments before looking at the capacity or
// deadline. Check the returned schedule itself, including ties for earliest.
const ids=["A","B","C"];
const key=(rows:string[][])=>JSON.stringify(rows.map(row=>row.slice().sort()));
function assignments(courses:Requirement[]){
  if(courses.some(c=>!c.completed && c.offered===null)) return null;
  const choices=courses.map(c=>c.completed?[-1]:c.offered!);
  const valid=[];
  for(const a of choices[0]) for(const b of choices[1]) for(const c of choices[2]) {
    const at=[a,b,c];
    if(courses.some((r,i)=>!r.completed && r.requires.some(p=>at[ids.indexOf(p)]>=at[i]))) continue;
    const rows=[0,1].map(t=>ids.filter((_,i)=>at[i]===t));
    valid.push({load:Math.max(rows[0].length,rows[1].length),finish:Math.max(a,b,c),key:key(rows)});
  }
  return valid.sort((a,b)=>a.finish-b.finish);
}

test("every three-course plan with two terms and distinct prerequisite pairs agrees with enumeration",()=>{
  const options=[[],[0],[1],[0,1],null];
  let cases=0, unknown=0, late=0, infeasible=0, possible=0;
  for(let edges=0;edges<64;edges++){
    const needs=ids.map((id,i)=>ids.filter(p=>p!==id).filter((_,j)=>edges & 1<<(2*i+j)));
    for(let offers=0;offers<125;offers++){
      const times=ids.map((_,i)=>options[Math.floor(offers/5**i)%5]);
      for(let done=0;done<8;done++){
        const courses=ids.map((id,i)=>course(id,times[i],needs[i],!!(done & 1<<i)));
        const legal=assignments(courses);
        for(let capacity=0;capacity<=8;capacity++){
          const fits=legal?.filter(v=>v.load<=capacity);
          const earliest=fits?.[0]?.finish??null;
          for(let target=0;target<=1;target++){
            const expected=!legal?"Unknown":earliest!==null && earliest<=target?"Possible":"Conflict";
            const input=plan(courses,capacity,target,2);
            const result=analyzeDegree(input);
            const valid=earliest===null ? result.schedule.length===0 :
              fits?.some(v=>v.finish===earliest && v.key===key(result.schedule));
            if(!valid || result.earliest!==earliest || result.verdict!==expected)
              throw Error(JSON.stringify({input,earliest,expected,fits,result}));
            if(!legal) unknown++;
            else if(earliest===null) infeasible++;
            else if(earliest>target) late++;
            else possible++;
            cases++;
          }
        }
      }
    }
  }
  expect({cases,unknown,late,infeasible,possible}).toEqual({
    cases:1152000,unknown:312192,late:64819,infeasible:399034,possible:375955
  });
},90_000);
