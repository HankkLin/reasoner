import type { Scenario } from "./examples.ts";

export type PracticeCase={domain:Scenario; number:string; text:string};

// Stable one-based numbers for the rehearsal links. Append future prompts
// at the end. Only the wording is supplied, never a result or confirmation.
const prompts:readonly (readonly [Scenario,string])[]=[
  ["membership","Lifetime grants: Workshop.\nGold grants: Workshop, Office hours.\nWhen Gold expires, remove all Gold benefits.\nKeep lifetime access.\nWill Workshop stay when Gold expires?"],
  ["membership","Lifetime grants: Archive.\nGold grants: Studio, Chat.\nWhen Gold expires, remove all Gold benefits.\nKeep lifetime access.\nWill Archive stay when Gold expires?"],
  ["membership","Lifetime grants: Workshop.\nGold grants: Workshop, Office hours.\nWhen Gold expires, remove all Gold benefits.\nKeep lifetime access.\nUnless the customer has a refund pending."],
  ["membership","Lifetime grants: Studio.\nGold grants: Studio, Chat.\nWhen Gold expires, remove all Gold benefits.\nKeep lifetime access.\nWill Chat stay when Gold expires?"],
  ["membership","Lifetime grants: Studio.\n\"Gold Plus\" grants: Studio, Forum.\nWhen \"Gold Plus\" expires, remove only \"Gold Plus\" grants.\nKeep lifetime access.\nWill Studio stay when \"Gold Plus\" expires?"],
  ["membership","Lifetime grants: Workshop.\nGold grants: Workshop, Chat.\nWhen Gold expires, remove all Gold benefits.\nKeep lifetime access.\nWill Workshop stay when Silver expires?"],
  ["graduation","Can I graduate by May 2027 with up to 4 courses per term?"],
  ["graduation","Can I graduate by May 2028 with up to 1 course per term?"],
  ["string","Graduate in August 2029. The internship accepts graduates from February 2029 through August 2029."],
  ["string","Graduate in June 2028. The internship accepts graduates from December 2027 through May 2028."],
  ["bilt","Split $100 equally among 3 people with a $40 cap."],
  ["bilt","Can we split $82.50 equally among 3 people with a $27.50 cap?"],
  ["peri","Place 14 students in 11 slots."],
  ["peri","Assign nine students to nine slots, one student per slot."],
  ["netlify","Keep a 15% discount on a $160 plan. The renewal rule charges the full price."],
  ["netlify","Keep a 25% discount on a $72 plan. The renewal rule keeps the discount."],
  ["vert","Purchased 2028-02-29. Delivered 2028-03-03. Allow refunds within 14 days of purchase."],
  ["vert","Purchased 2027-02-29. Delivered 2027-03-03. Allow refunds within 14 days of delivery."],
  ["membership","Gold grants: Workshop, Office hours.\nWhen Gold expires, remove all Gold benefits.\nWill I keep Workshop when Gold expires?"],
  ["membership","Lifetime grants: Workshop.\nGold grants: Workshop, Office hours.\nWhen Gold expires, remove all Gold benefits.\nWill Workshop stay if I cancel Gold?"]
];

// Read this once when a new tab opens. No rule, user data or answer is
// accepted from the URL. Leave other anchors, such as #review, alone.
export function practiceFromHash(hash:string):PracticeCase|null|undefined {
  if(!hash.startsWith("#practice-")) return;
  const number=/^#practice-([0-9]{2})$/.exec(hash)?.[1];
  const prompt=number && prompts[Number(number)-1];
  if(!prompt) return null;
  return {domain:prompt[0],number,text:prompt[1]};
}
