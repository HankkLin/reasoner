import { membership, type Membership } from "./shared/review.ts";
import { policy, replay, type Event } from "./shared/entitlements.ts";

type Combination = { others:string[]; lost:string[]; ends:string[]; stillLost:string[] };
export type Combinations =
  | {ok:true; rows:Combination[]; conflicts:number; repairedConflicts:number}
  | {ok:false; message:string};

// One target always expires. Each other supplied purchase is present or
// absent, keeping every supplied grant on that purchase together. This gives
// at most 2^7 histories. A combination is not a frequency estimate.
export function analyzeCombinations(raw:unknown):Combinations {
  const parsed=membership.safeParse(raw);
  if (!parsed.success) return {ok:false,message:"Confirm the subscription and up to seven other purchases with their benefits."};
  const scenario=parsed.data;
  const target=scenario.rules.target;
  const products=scenario.facts.products.filter(p=>p.id!==target);
  const broad:Membership={...scenario,rules:{...scenario.rules,expiry:"associated"}};
  const fixed:Membership={...scenario,rules:{...scenario.rules,expiry:policy}};
  const rows:Combination[]=[];
  for(let mask=0;mask<2**products.length;mask++){
    const others=products.filter((_,i)=>mask&(1<<i)).map(p=>p.id);
    const events:Event[]=[...others.map(id=>({type:"purchase" as const,id})),
      {type:"purchase",id:target},{type:"cancel",id:target},{type:"expire",id:target}];
    const left=replay(broad,events)?.at(-1);
    const right=replay(fixed,events)?.at(-1);
    if (!left||!right) return {ok:false,message:"A purchase history could not be evaluated."};
    const remaining=new Set(right.grants.map(g=>g.benefit));
    const ends=right.removed.filter(g=>!remaining.has(g.benefit)).map(g=>g.benefit);
    rows.push({others,lost:left.lost,ends,stillLost:right.lost});
  }
  return {ok:true,rows,conflicts:rows.filter(r=>r.lost.length).length,
    repairedConflicts:rows.filter(r=>r.stillLost.length).length};
}
