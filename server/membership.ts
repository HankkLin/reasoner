import { z } from "zod";
import { evaluate, identifier, policy, properties, scope, type Grant } from "./proof.ts";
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
export type Event = { type: "purchase" | "cancel" | "expire" | "remove"; id: string };
export type Frame = {
  event: Event;
  grants: Grant[];
  active: string[];
  nonrenewing: string[];
  lost: string[];
  removed: Grant[];
};

// Track what is paid for separately from what the proposed automation actually grants.
// Membership IDs identify purchases, so a second purchase after expiry must have a fresh ID.
export function replay(data: Membership, events: Event[]): Frame[] | null {
  const active = new Set<string>();
  const ended = new Set<string>();
  const nonrenewing = new Set<string>();
  const frames: Frame[] = [];
  let grants: Grant[] = [];
  for (const event of events) {
    const { id, type } = event;
    if (!["purchase", "cancel", "expire", "remove"].includes(type)) return null;
    const item = data.facts.products.find(p => p.id === id);
    if (!item || ((type === "cancel" || type === "expire") && item.kind !== "subscription")) return null;
    const before = grants;
    if (type === "purchase") {
      if (ended.has(id)) return null;
      if (!active.has(id)) {
        active.add(id);
        grants = grants.concat(item.benefits.map(benefit => ({ membership: id, benefit })));
      }
    } else if (type === "cancel") {
      if (!active.has(id)) return null;
      nonrenewing.add(id);
    } else if (!ended.has(id)) {
      if (!active.delete(id)) return null;
      nonrenewing.delete(id);
      ended.add(id);
      const broad = type === "expire" && id === data.rules.target && data.rules.expiry === "associated";
      grants = grants.filter(g => broad ? !item.benefits.includes(g.benefit) : g.membership !== id);
    }
    const owed = data.facts.products.filter(p => active.has(p.id)).flatMap(p => p.benefits);
    const lost = [...new Set(owed)].filter(name => !grants.some(g => g.benefit === name));
    frames.push({ event, active: [...active], nonrenewing: [...nonrenewing], grants,
      lost, removed: before.filter(g => !grants.includes(g)) });
  }
  return frames;
}

// A lost benefit needs at most one surviving grant as a witness. Search breadth-first
// through period-end histories with one other purchase and the target subscription.
// Use the risky rule to choose the comparison trace so repairs never move the goalposts.
export function discover(data: Membership, limit = 256) {
  const target = data.rules.target;
  const others = data.facts.products.filter(p => p.id !== target).map(p => p.id);
  const baseline: Membership = { ...data, rules: { ...data.rules, expiry: "associated" } };
  const queue: Event[][] = [[]];
  let fallback: Event[] | undefined;
  let checked = 0;
  while (queue.length) {
    if (++checked > limit) return null;
    const events = queue.shift()!;
    const last = replay(baseline, events)!.at(-1);
    if (last?.event.type === "expire") {
      if (last.lost.length) return { events, checked };
      if (!fallback || fallback.length < events.length) fallback = events;
      continue;
    }
    const active = last?.active ?? [];
    if (!active.some(id => id !== target)) {
      for (const id of others) queue.push([...events, { type: "purchase", id }]);
    }
    const type = !active.includes(target) ? "purchase" : !last?.nonrenewing.includes(target) ? "cancel" : "expire";
    queue.push([...events, { type, id: target }]);
  }
  return fallback ? { events: fallback, checked } : null;
}

export type MembershipResult = {
  verdict: "Unknown" | "Conflict" | "Possible" | "Verified";
  ruleIds: string[];
  explanation: string;
  frames: Frame[];
  events: Event[];
  checked: number;
  repairs: { change: "preserve" | "revoke-all"; label: string }[];
  proof: null | { policy: string; source: string; properties: readonly string[] };
  evidence: string;
  provenance?: Membership["provenance"];
};

export function unknown(explanation: string): MembershipResult {
  return { verdict: "Unknown", ruleIds: [], explanation, frames: [], events: [], checked: 0, repairs: [],
    proof: null, evidence: "No complete, confirmed example to check." };
}

export async function analyzeMembership(raw: unknown, releaseDir: string, limit?: number): Promise<MembershipResult> {
  const parsed = membership.safeParse(raw);
  if (!parsed.success) return unknown("Confirm the rule, a subscription and its benefit mappings before reviewing access.");
  const data = parsed.data;
  const found = discover(data, limit);
  if (!found) return unknown("The search ended before it could complete a comparison.");
  const { events, checked } = found;
  const frames = replay(data, events)!;
  const target = data.rules.target;
  const final = frames.at(-1)!;
  const corrected = data.rules.expiry === policy;
  const result: MembershipResult = {
    verdict: "Possible", frames, events, checked, proof: null, provenance: data.provenance,
    ruleIds: ["keep-until-expiry", corrected ? policy : "remove-associated", "keep-active-grants"],
    explanation: "The modeled expiry leaves every active purchase with its benefits.",
    evidence: "Bounded replay of one user’s purchases, cancellation and period end.",
    repairs: corrected ? [{ change: "revoke-all", label: "Compare broad removal" }] : []
  };
  if (final.lost.length) {
    const sources = data.facts.products.filter(p => final.active.includes(p.id) && p.benefits.some(b => final.lost.includes(b)));
    return { ...result, verdict: "Conflict",
      explanation: target + " expires. The rule removes " + final.lost.join(", ") + " even though " +
        sources.map(p => p.id).join(", ") + " still grants access.",
      repairs: [{ change: "preserve", label: "Remove only " + target + " grants" }] };
  }
  const list = new Intl.ListFormat("en");
  const kept = new Set(final.grants.map(g => g.benefit));
  const ended = final.removed.filter(g => !kept.has(g.benefit)).map(g => g.benefit);
  const retained = kept.size ? list.format(final.active) + " still grants " + list.format(kept) + "." : "";
  const expired = ended.length ? "Access to " + list.format(ended) + " ends with " + target + "." :
    "Another purchase covers every benefit in " + target + ".";
  result.explanation = [retained, expired].filter(Boolean).join(" ");
  if (corrected) {
    const evaluated = await evaluate(releaseDir, { policy, expired: target, grants: frames.at(-2)!.grants });
    if (evaluated) {
      final.grants = evaluated.grants;
      result.verdict = "Verified";
      result.proof = { policy, source: evaluated.source, properties };
      result.evidence = scope;
    } else {
      result.evidence += " The matching Lean check was unavailable. This result describes only this example.";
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
