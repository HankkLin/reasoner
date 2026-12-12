import type { Frame, MembershipResult } from "../server/membership.ts";

function outcome(frame:Frame,benefit:string) {
  if (frame.lost.includes(benefit)) return "Lost";
  return frame.grants.some(g=>g.benefit===benefit) ? "Kept" : "Ends";
}

// All rows come from the two observed replays. Neither a label nor a
// counterexample in one history is evidence for a different purchase history.
export function sameHistory(a:MembershipResult, b:MembershipResult) {
  return a.frames.length>1 && a.frames.length===b.frames.length &&
    JSON.stringify(a.events)===JSON.stringify(b.events) &&
    JSON.stringify(a.frames.slice(0,-1))===JSON.stringify(b.frames.slice(0,-1)) &&
    JSON.stringify(a.frames.at(-1)?.event)===JSON.stringify(b.frames.at(-1)?.event) &&
    JSON.stringify(a.frames.at(-1)?.active)===JSON.stringify(b.frames.at(-1)?.active);
}

export function compareExpiry(original:MembershipResult, repaired:MembershipResult) {
  if (!sameHistory(original,repaired)) throw Error("These purchase histories do not match.");
  const before=original.frames.at(-2)!;
  const left=original.frames.at(-1)!;
  const right=repaired.frames.at(-1)!;
  const names=[...new Set(before.grants.map(g=>g.benefit))];
  return names.map((name,i)=>({
    name,n:i+1,
    shared:before.grants.some(g=>g.benefit===name && g.membership!==left.event.id),
    original:outcome(left,name),repaired:outcome(right,name)
  }));
}

export function summary(original:MembershipResult,repaired:MembershipResult,version:string) {
  const rows=compareExpiry(original,repaired);
  const proof=repaired.verdict==="Verified"?repaired.proof:null;
  // Build from a closed set of fields. Exclude the proposal, user and
  // catalog labels, identifiers, free-form explanations and file names.
  const items=rows.map(r=>["Benefit "+r.n, r.shared?"Yes":"No", r.original, r.repaired].join(" | "));
  return [
    "Asterisk · Expiry comparison","Build "+version,"",
    "Synthetic purchases for one customer. Same history for both rules.",
    "Mappings from "+(original.provenance?.source??"synthetic")+" data, confirmed for this replay.",
    "Names and original text are omitted. Benefit numbers match the comparison on screen.",
    "",
    "The original rule removes all benefits linked to the expiring plan.",
    "The repair removes only that plan’s grants.",
    "Stopping renewal keeps access until the end of the paid period.",
    "",
    "Benefit | Covered by another purchase | Original | Repaired", ...items,
    "",
    "Lost means a benefit was still owed. Ends means no remaining purchase grants it.",
    ...(proof?["Lean checked the removal operation for one user.",
      "Policy "+proof.policy,"Source SHA-256 "+proof.source,...proof.properties]:
      ["The matching Lean proof was unavailable. Only the example was replayed."]),
    "This review assumes correct grants and expiry events. It does not certify billing, account data or policy wording.",
    ""
  ].join("\n");
}
