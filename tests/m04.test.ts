import { expect, test } from "vitest";
import { analyzeMembership, discover, replay, type Event, type Membership } from "../server/membership.ts";
import { policy } from "../server/proof.ts";
import { example } from "./member-cases.ts";
import { testPreview } from "./support.ts";

const life: Event = { type: "purchase", id: "Lifetime" };
const pro: Event = { type: "purchase", id: "Pro" };
const cancel: Event = { type: "cancel", id: "Pro" };
const expire: Event = { type: "expire", id: "Pro" };
const remove: Event = { type: "remove", id: "Lifetime" };
const history = [life, pro, cancel, expire];

test("find and replay the first loss with arbitrary IDs and no false alarm when disjoint", async () => {
  for (const data of [example(), example("Paid up", "Creator+", "Writing 2", "Studio"), example("A", "B", "中文", "Office hours")]) {
    const first = discover(data);
    expect(first).toEqual(discover(data));
    expect(first!.events.map(e => e.type)).toEqual(["purchase", "purchase", "cancel", "expire"]);
    const frames = replay(data, first!.events)!;
    expect(frames[2].grants).toEqual(frames[1].grants);
    expect(frames[2].nonrenewing).toEqual([data.rules.target]);
    expect(frames[3].lost).toEqual(data.facts.products[0].benefits);
    expect(frames[3].grants).toEqual([]);
    expect((await analyzeMembership(data, "missing")).verdict).toBe("Conflict");
    const repaired = structuredClone(data);
    repaired.rules.expiry = policy;
    expect(replay(repaired, first!.events)![3].grants).toEqual([
      { membership: data.facts.products[0].id, benefit: data.facts.products[0].benefits[0] }
    ]);
    expect((await analyzeMembership(repaired, "missing")).verdict).toBe("Possible");
    data.facts.products[0].benefits = ["independent"];
    const separate = await analyzeMembership(data, "missing");
    expect(separate.verdict).toBe("Possible");
    expect(separate.frames.at(-1)?.lost).toEqual([]);
  }
});

test("later products are searched even when the first independent purchase has no overlap", () => {
  const data = example();
  data.facts.products.unshift({ id: "Other", kind: "one-time", benefits: ["Tea"] });
  expect(discover(data)?.events).toEqual(history);
  expect(replay(data, [{type: "purchase", id: "Other"}, ...history])!.at(-1)?.grants)
    .toEqual([{ membership: "Other", benefit: "Tea" }]);
});

test("the largest supported catalog returns a witness within the local search budget", async () => {
  const data = example();
  data.facts.products = Array.from({ length: 8 }, (_, i) => ({
    id: i === 0 ? "Pro" : "plan-" + i, kind: "subscription",
    benefits: Array.from({ length: 8 }, (_, j) => i + "-" + j)
  }));
  const start = performance.now();
  const noOverlap = await analyzeMembership(data, ".");
  expect(noOverlap.verdict).toBe("Possible");
  data.facts.products[7].benefits[7] = "0-4";
  const conflict = await analyzeMembership(data, ".");
  expect(conflict.frames.at(-1)?.lost).toEqual(["0-4"]);
  expect(performance.now() - start).toBeLessThan(500);
});

test("renewal, either purchase, both removed, duplicates, unrelated events and unknown state", async () => {
  const data = example();
  data.rules.expiry = policy;
  for (const [events, expected] of [
    [[life], ["Course"]], [[pro], ["Course", "Chat"]], [[pro, pro], ["Course", "Chat"]],
    [[life, pro, cancel, cancel], ["Course", "Chat"]], [[life, pro, remove], ["Course", "Chat"]],
    [history, ["Course"]], [[...history, expire], ["Course"]], [[...history, remove], []],
    [[life, pro, remove, cancel, expire], []]
  ] as [Event[], string[]][]) {
    expect([...new Set(replay(data, events)!.at(-1)!.grants.map(g => g.benefit))]).toEqual(expected);
  }
  expect(replay(data, [{type: "purchase", id: "unknown"}])).toBeNull();
  expect(replay(data, [life, {type: "unknown", id: "Lifetime"} as unknown as Event])).toBeNull();
  expect(replay(data, [expire])).toBeNull();
  expect(replay(data, [life, {type: "cancel", id: "Lifetime"}])).toBeNull();
  expect(discover(data, 1)).toBeNull();
  for (const bad of [{}, { ...data, confirmed: false }, { ...data, facts: {} },
    { ...data, facts: { products: [data.facts.products[1], data.facts.products[1]] } },
    { ...data, rules: { ...data.rules, expiry: "custom-executable" } }]) {
    expect((await analyzeMembership(bad, "missing")).verdict).toBe("Unknown");
  }
  expect((await analyzeMembership(data, "missing", 1)).verdict).toBe("Unknown");
});

// Independent oracle. Recompute benefits from live subscriptions at every prefix,
// tracking the last time a broad removal suppressed an earlier purchase.
function oracle(data: Membership, events: Event[]) {
  const active = new Map<string, number>();
  const removed = new Set<string>();
  const cutoff = new Map<string, number>();
  for (const [i, e] of events.entries()) {
    const product = data.facts.products.find(p => p.id === e.id)!;
    if (e.type === "purchase") {
      if (removed.has(e.id)) return null;
      if (!active.has(e.id)) active.set(e.id, i);
    } else {
      if (e.type !== "remove" && product.kind !== "subscription") return null;
      if (removed.has(e.id) && e.type !== "cancel") continue;
      if (!active.has(e.id)) return null;
      if (e.type === "cancel") continue;
      active.delete(e.id);
      removed.add(e.id);
      if (e.type === "expire" && e.id === data.rules.target && data.rules.expiry === "associated") {
        product.benefits.forEach(b => cutoff.set(b, i));
      }
    }
  }
  return data.facts.products.flatMap(p => p.benefits.filter(b =>
    active.has(p.id) && active.get(p.id)! > (cutoff.get(b) ?? -1)).map(b => p.id + "/" + b)).sort();
}

test("exhaustive prefixes through length five agree with the independent evaluator", () => {
  const data = example();
  let checked = 0;
  function walk(events: Event[]) {
    const expected = oracle(data, events);
    const actual = replay(data, events);
    const got = actual?.at(-1)?.grants.map(g => g.membership + "/" + g.benefit).sort() ?? null;
    if (JSON.stringify(expected) !== JSON.stringify(got)) throw Error(JSON.stringify({ events, expected, got }));
    checked++;
    if (events.length < 5) for (const e of [life, pro, cancel, expire, remove]) walk([...events, e]);
  }
  for (const mode of ["associated", policy] as const) {
    data.rules.expiry = mode;
    for (const e of [life, pro, cancel, expire, remove]) walk([e]);
  }
  expect(checked).toBe(7810);
});

test("API requires confirmation, repairs only the revocation rule, and reverses on the same history", async () => {
  const pair = await testPreview();
  try {
    const post = async (path: string, body: unknown) => (await fetch(pair.url + "/api/" + path,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
    const input = example();
    expect((await post("analyze", { ...input, confirmed: false })).verdict).toBe("Unknown");
    const initial = await post("analyze", input);
    expect(initial.verdict).toBe("Conflict");
    expect(initial.ruleIds).toContain("keep-active-grants");
    expect(initial.events).toEqual(history);
    const fixed = await post("repair", { scenario: input, change: "preserve" });
    expect(fixed.scenario).toEqual({ ...input, rules: { ...input.rules, expiry: policy } });
    expect(fixed.result).toMatchObject({ verdict: "Verified", events: history, proof: { policy } });
    expect(fixed.result.frames.at(-1).grants).toEqual([{membership: "Lifetime", benefit: "Course"}]);
    const undo = await post("repair", { scenario: fixed.scenario, change: "revoke-all" });
    expect(undo.scenario).toEqual(input);
    expect(undo.result).toEqual(initial);
    expect((await post("repair", { scenario: input, change: "invalid" })).verdict).toBe("Unknown");
  } finally { await pair.stop(); }
});
