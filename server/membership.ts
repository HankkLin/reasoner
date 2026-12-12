import { z } from "zod";
import { evaluate, identifier, policy, properties, scope } from "./proof.ts";
import { analyzeTrace, unavailable, unknown, type MembershipResult } from "./shared/entitlements.ts";
export { replay, discover, unknown, type Event, type Frame, type MembershipResult } from "./shared/entitlements.ts";
import { parseRule } from "./language.ts";
import { benefitLabel, consistentLabels, validBenefit } from "./shared/benefits.ts";

const distinct = (items: string[]) => new Set(items).size === items.length;
const product = z.strictObject({
  id: identifier,
  kind: z.enum(["one-time", "subscription"]),
  benefits: z.array(z.string().max(256).transform(benefitLabel).refine(validBenefit)).min(1).max(8).refine(distinct)
});
const rules = z.strictObject({
  target: identifier, expiry: z.enum(["associated", policy]),
  renewal: z.literal("keep-until-expiry"), guarantee: z.literal("preserve-active")
});
export const membership = z.strictObject({
  domain: z.literal("membership"),
  proposal: z.string().min(1).max(1200).optional(),
  facts: z.strictObject({ products: z.array(product).min(1).max(8) }),
  confirmed: z.literal(true), rules,
  assumptions: z.tuple([z.literal("one-user"), z.literal("accurate-grants")]),
  provenance: z.strictObject({ source: z.enum(["synthetic", "public", "catalog", "sandbox", "mixed"]),
    imports: z.array(z.strictObject({purchase: identifier, source: z.enum(["public","catalog","sandbox"]),
      asOf: z.iso.datetime()})).max(8).optional(),
    asOf: z.iso.datetime().optional() })
}).refine(({ facts, rules }) => distinct(facts.products.map(p => p.id)) &&
    consistentLabels(facts.products.flatMap(p=>p.benefits)) &&
    facts.products.some(p => p.id === rules.target && p.kind === "subscription"))
  .refine(({ proposal, rules }) => {
    if (proposal === undefined) return true;
    const parsed = parseRule({ domain: "membership", text: proposal });
    return parsed.supported && parsed.values.target === rules.target;
  });

export type Membership = z.infer<typeof membership>;
export type Product = z.infer<typeof product>;

export async function analyzeMembership(raw: unknown, releaseDir: string, limit?: number): Promise<MembershipResult> {
  const parsed = membership.safeParse(raw);
  if (!parsed.success) return unknown("Confirm the rule, a subscription and its benefit mappings before reviewing access.");
  const data = parsed.data;
  const result = analyzeTrace(data,limit);
  if (data.rules.expiry === policy && result.verdict === "Possible") {
    const target = data.rules.target;
    const { frames } = result;
    const final = frames.at(-1)!;
    const evaluated = await evaluate(releaseDir, { policy, expired: target, grants: frames.at(-2)!.grants });
    if (evaluated) {
      final.grants = evaluated.grants;
      result.verdict = "Verified";
      result.proof = { policy, source: evaluated.source, properties };
      result.evidence = scope;
    } else {
      result.evidence += unavailable;
    }
  }
  return result;
}

const change = z.strictObject({ scenario: membership, change: z.enum(["preserve", "revoke-all"]) });
export async function repair(raw: unknown, releaseDir: string) {
  const parsed = change.safeParse(raw);
  if (!parsed.success) return unknown("Select a supported change on a confirmed rule.");
  const { scenario, change: action } = parsed.data;
  scenario.rules.expiry = action === "preserve" ? policy : "associated";
  return { scenario, result: await analyzeMembership(scenario, releaseDir) };
}
