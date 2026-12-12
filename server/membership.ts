import { evaluate, policy, properties, scope } from "./proof.ts";
import { applyChange, reviewMembership } from "./shared/review.ts";
import type { MembershipResult } from "./shared/entitlements.ts";
export { membership, type Membership, type Product } from "./shared/review.ts";
export { replay, discover, unknown, type Event, type Frame, type MembershipResult } from "./shared/entitlements.ts";

export async function analyzeMembership(raw: unknown, releaseDir: string, limit?: number): Promise<MembershipResult> {
  const {data, result} = reviewMembership(raw,limit);
  if (data?.rules.expiry === policy && result.verdict === "Possible") {
    const { frames } = result;
    const evaluated = await evaluate(releaseDir, { policy, expired: data.rules.target, grants: frames.at(-2)!.grants });
    if (evaluated) {
      frames.at(-1)!.grants = evaluated.grants;
      result.verdict = "Verified";
      result.proof = { policy, source: evaluated.source, properties };
      result.evidence = scope;
    }
  }
  return result;
}

export function repair(raw: unknown, releaseDir: string) {
  return applyChange(raw, scenario => analyzeMembership(scenario, releaseDir));
}
