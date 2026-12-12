import type { Membership, MembershipResult } from "../server/membership.ts";
import { analyzeTrace, policy, properties, proofSource, scope, unavailable } from "../server/shared/entitlements.ts";

// Compare JSON values without depending on object key order. Order matters for
// the event sequence and every frame in it.
export function equal(a:unknown, b:unknown):boolean {
  if (a===b) return true;
  if (!a || !b || typeof a!=="object" || typeof b!=="object" || Array.isArray(a)!==Array.isArray(b)) return false;
  const left=a as Record<string,unknown>, right=b as Record<string,unknown>;
  const keys=Object.keys(left);
  return keys.length===Object.keys(right).length &&
    keys.every(key=>Object.hasOwn(right,key) && equal(left[key],right[key]));
}

// The local server remains the authority on whether Lean ran. This check
// rejects stale answers, proof scopes and mixed versions before rendering.
export function matchesReplay(scenario:Membership, reply:MembershipResult) {
  if (!reply?.frames?.length) return false;
  const expected=analyzeTrace(scenario);
  if (scenario.rules.expiry!==policy || expected.verdict!=="Possible") return equal(expected,reply);
  if (reply.verdict==="Verified") {
    return equal(reply.proof,{policy,source:proofSource,properties}) && reply.evidence===scope &&
      equal({...reply,verdict:"Possible",proof:null,evidence:expected.evidence},expected);
  }
  return equal({...expected,evidence:expected.evidence+unavailable},reply);
}

export function matchesRepair(prior:Membership, reply:{scenario:Membership;result:MembershipResult}) {
  const expiry=prior.rules.expiry===policy ? "associated" : policy;
  const expected:Membership={...prior,rules:{...prior.rules,expiry}};
  return equal(expected,reply?.scenario) && matchesReplay(expected,reply.result);
}

export function matchesReadiness(version: string, info: unknown) {
  return equal(info, { version, available: true, policy, scope, properties, source: proofSource });
}
