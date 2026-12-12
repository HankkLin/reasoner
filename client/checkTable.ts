import type { Combinations } from "../server/combinations.ts";
import type { Membership } from "../server/membership.ts";

// Check the returned table against independently computed intersections. One
// missing or duplicated case would make the displayed counts misleading.
export function completeTable(scenario:Membership, result:Combinations) {
  if (!result?.ok) return false;
  const target=scenario.facts.products.find(p=>p.id===scenario.rules.target);
  const others=scenario.facts.products.filter(p=>p!==target);
  if (!target || !Array.isArray(result.rows) || result.rows.length!==2**others.length) return false;
  const same=(actual:unknown,expected:string[])=>Array.isArray(actual) &&
    actual.length===expected.length && new Set(actual).size===expected.length && expected.every(key=>actual.includes(key));
  let conflicts=0;
  for(let mask=0;mask<result.rows.length;mask++){
    const row=result.rows[mask];
    const chosen=others.filter((_,i)=>mask&(1<<i));
    const active=new Set(chosen.flatMap(p=>p.benefits));
    const owed=target.benefits.filter(name=>active.has(name));
    const ends=target.benefits.filter(name=>!active.has(name));
    if (!same(row?.others,chosen.map(p=>p.id)) || !same(row.lost,owed) ||
      !same(row.ends,ends) || !same(row.stillLost,[])) return false;
    if(owed.length) conflicts++;
  }
  return result.conflicts===conflicts && result.repairedConflicts===0;
}
