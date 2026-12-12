import { z } from "zod";
import { identifier } from "./identifier.ts";
import { policy, analyzeTrace, unavailable, unknown, type MembershipResult } from "./entitlements.ts";
import { parseRule } from "../language.ts";
import { benefitLabel, consistentLabels, validBenefit } from "./benefits.ts";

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

// Both entry points start with a validated replay. Only the server can
// replace the example's evidence with a receipt from the native program.
export function reviewMembership(raw: unknown, limit?: number) {
  const parsed = membership.safeParse(raw);
  if (!parsed.success) return { data: null,
    result: unknown("Confirm the rule, a subscription and its benefit mappings before reviewing access.") };
  const data = parsed.data;
  const result = analyzeTrace(data,limit);
  if (data.rules.expiry === policy && result.verdict === "Possible") result.evidence += unavailable;
  return { data, result };
}

const change = z.strictObject({ scenario: membership, change: z.enum(["preserve", "revoke-all"]) });
export async function applyChange(raw: unknown, check: (input: Membership) => MembershipResult | Promise<MembershipResult>) {
  const parsed = change.safeParse(raw);
  if (!parsed.success) return unknown("Select a supported change on a confirmed rule.");
  const { scenario, change: action } = parsed.data;
  scenario.rules.expiry = action === "preserve" ? policy : "associated";
  return { scenario, result: await check(scenario) };
}
