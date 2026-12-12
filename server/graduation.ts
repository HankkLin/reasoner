import { z } from "zod";
import { identifier } from "./shared/identifier.ts";
import { normalizeLabel, validLabel } from "./shared/labels.ts";

const unique = <T>(items: T[]) => new Set(items).size === items.length;
const seasons = ["Winter", "Spring", "Summer", "Fall"] as const;
const term = z.strictObject({ season: z.enum(seasons), year: z.int().min(2000).max(2150) });
const slot = z.int().min(0).max(5);
const requirement = z.strictObject({
  id: identifier, name: identifier.refine(validLabel).transform(normalizeLabel), completed: z.boolean(),
  offered: z.array(slot).max(6).refine(unique).nullable(),
  requires: z.array(identifier).max(8).refine(unique)
});
const degree = z.strictObject({
  domain: z.literal("graduation"), confirmed: z.literal(true),
  rules: z.strictObject({ capacity: z.int().min(0).max(8), target: slot }),
  facts: z.strictObject({
    courses: z.array(requirement).min(1).max(8), terms: z.array(term).min(1).max(6)
  }),
  assumptions: z.tuple([z.literal("strict-prerequisites"), z.literal("listed-offerings")]),
  provenance: z.strictObject({ source: z.literal("local") })
}).refine(({ facts: {courses, terms}, rules }) => {
  const time = terms.map(t => t.year * seasons.length + seasons.indexOf(t.season));
  const ids = courses.map(c => c.id);
  return unique(ids) && unique(courses.map(c => c.name.toLowerCase())) &&
    time.every((t,i) => i === 0 || t > time[i-1]) && rules.target < terms.length &&
    courses.every(c => c.requires.every(id => ids.includes(id)) && !c.offered?.some(t => t >= terms.length));
});

export type DegreePlan = z.infer<typeof degree>;
export type Requirement = z.infer<typeof requirement>;
export type DegreeResult = {
  verdict: "Possible" | "Conflict" | "Unknown";
  earliest: number | null;
  schedule: string[][];
  explanation: string;
  evidence: string;
  ruleIds: string[];
  repairs: { course: string; label: string; change: "completed" }[];
  visited: number;
};
export function termName(t: DegreePlan["facts"]["terms"][number]) {
  return t.season + " " + t.year;
}

// Independent forward validation. Nothing taken in the current term counts as
// completed until every registration in that term has been checked.
export function validateSchedule(data: DegreePlan, schedule: string[][]): boolean {
  const {courses, terms} = data.facts;
  if (schedule.length !== terms.length) return false;
  const finished = new Set(courses.filter(c => c.completed).map(c => c.id));
  for (const [t, group] of schedule.entries()) {
    if (!unique(group) || group.length > data.rules.capacity) return false;
    for (const id of group) {
      const c = courses.find(c => c.id === id);
      if (!c || finished.has(id) || !c.offered?.includes(t) || !c.requires.every(dep => finished.has(dep))) return false;
    }
    for (const id of group) finished.add(id);
  }
  return courses.every(c => finished.has(c.id));
}

type Solution = { finish: number; masks: number[] };
function search(data: DegreePlan, limit: number) {
  const {courses, terms} = data.facts;
  const n = courses.length;
  const capacity = data.rules.capacity;
  const complete = (1 << n) - 1;
  const bit = (i: number) => 1 << i;
  const start = courses.reduce((m,c,i) => c.completed ? m | bit(i) : m, 0);
  const deps = courses.map(c => c.requires.reduce((m,id) => m | bit(courses.findIndex(x => x.id === id)), 0));
  const offered = terms.map((_,t) => courses.reduce((m,c,i) => c.offered?.includes(t) ? m | bit(i) : m, 0));
  const counts = new Uint8Array(complete + 1);
  for (let m = 1; m <= complete; m++) counts[m] = 1 + counts[m & (m - 1)];
  const memo = new Map<number, Solution | null>();
  let exhausted = false;
  function visit(t: number, done: number): Solution | null {
    const key = (t << n) | done;
    if (memo.has(key)) return memo.get(key)!;
    if (memo.size >= limit) { exhausted = true; return null; }
    memo.set(key, null);
    if (done === complete) {
      const answer = { finish: t - 1, masks: Array<number>(terms.length - t).fill(0) };
      memo.set(key, answer);
      return answer;
    }
    const remaining = complete ^ done;
    if (counts[remaining] > capacity * (terms.length - t)) return null;
    const future = offered.slice(t).reduce((m, a) => m | a, 0);
    if ((future & remaining) !== remaining) return null;
    let ready = remaining & offered[t];
    for (let i = 0; i < n; i++) if ((deps[i] & done) !== deps[i]) ready &= ~bit(i);
    // If a slot is empty, moving any ready course earlier can only help its
    // successors. Enumerate every maximal choice when capacity forces a tradeoff.
    const count = Math.min(capacity, counts[ready]);
    const lowerBound = t + Math.ceil(counts[remaining] / capacity) - 1;
    let best: Solution | null = null;
    for (let take = ready; ; take = (take - 1) & ready) {
      if (counts[take] === count) {
        const rest = visit(t + 1, done | take);
        if (exhausted) return null;
        if (rest && (!best || rest.finish < best.finish)) {
          best = { finish: rest.finish, masks: [take, ...rest.masks] };
          if (best.finish === lowerBound) break;
        }
      }
      if (take === 0) break;
    }
    memo.set(key, best);
    return best;
  }
  const result = visit(0, start);
  return { result, visited: memo.size, exhausted };
}

// Earliest prerequisite chain with unlimited seats, used to distinguish a
// timetable dependency from competition for capacity.
function limits(data: DegreePlan) {
  const {courses, terms} = data.facts;
  type Bound = { finish: number; chain: Requirement[] };
  const bounds = new Map<string, Bound>();
  let issue = "";
  function find(c: Requirement, path: Requirement[]): Bound {
    if (c.completed) return { finish: -1, chain: [] };
    if (bounds.has(c.id)) return bounds.get(c.id)!;
    if (path.includes(c)) {
      issue = "Prerequisite cycle through " + [...path.slice(path.indexOf(c)), c].map(x => x.name).join(" → ") + ".";
      return { finish: Infinity, chain: [] };
    }
    let before: Bound = { finish: -1, chain: [] };
    for (const id of c.requires) {
      const dep = find(courses.find(x => x.id === id)!, [...path, c]);
      if (dep.finish > before.finish) before = dep;
    }
    const finish = Math.min(...(c.offered ?? []).filter(t => t > before.finish));
    if (!Number.isFinite(finish) && !issue) {
      const previous = before.chain.at(-1);
      issue = previous ? c.name + " has no listed offering after " + previous.name + " in " + termName(terms[before.finish]) + "."
        : c.name + " has no offering in the selected terms.";
    }
    const value = { finish, chain: [...before.chain, c] };
    bounds.set(c.id, value);
    return value;
  }
  const last = courses.map(c => find(c, [])).sort((a,b) => b.finish - a.finish)[0];
  return { last, bounds, issue };
}

export function analyzeDegree(input: unknown, limit = 1792): DegreeResult {
  const base: DegreeResult = {
    verdict: "Unknown", earliest: null, schedule: [], repairs: [], visited: 0,
    explanation: "Check the course names, prerequisites and ordered terms.",
    evidence: "Only listed course offerings and strict prerequisites are considered.",
    ruleIds: ["listed-offerings", "prior-term", "term-capacity", "target-term"]
  };
  const parsed = degree.safeParse(input);
  if (!parsed.success) return base;
  const data = parsed.data;
  const {courses, terms} = data.facts;
  const missing = courses.find(c => c.offered === null && !c.completed);
  if (missing) return { ...base, explanation: "Add the missing availability for " + missing.name + "." };
  const {result, exhausted, visited} = search(data, limit);
  base.visited = visited;
  if (exhausted) return { ...base, explanation: "The search limit was reached. Try a smaller course list." };
  const {last, bounds, issue} = limits(data);
  const capacity = data.rules.capacity + (data.rules.capacity === 1 ? " course" : " courses") + " per term";
  if (!result) return { ...base, verdict: "Conflict",
    explanation: issue || "The capacity limit of " + capacity + " cannot fit these offerings before the horizon ends." };
  const schedule = result.masks.map(mask => courses.filter((_,i) => mask & (1<<i)).map(c => c.id));
  if (!validateSchedule(data, schedule)) return { ...base, explanation: "Could not validate this schedule." };
  const earliest = result.finish;
  const label = (t: number) => termName(terms[t]);
  const late = earliest > data.rules.target;
  let explanation = "All requirements are already complete.";
  if (earliest >= 0) {
    if (last.finish < earliest) {
      explanation = "With a limit of " + capacity + ", the earliest schedule finishes in " + label(earliest) + ".";
    } else {
      explanation = last.chain.map((c,i) => c.name + (i === 0 ? " is first available in " :
        " must follow " + last.chain[i-1].name + ", so its earliest term is ") + label(bounds.get(c.id)!.finish) + ".").join(" ");
    }
    if (late) explanation += " This misses the " + label(data.rules.target) + " deadline.";
  }
  return { ...base, verdict: late ? "Conflict" : "Possible", earliest, schedule, explanation,
    repairs: late ? last.chain.slice(0,-1).map(c => ({ course: c.id, change: "completed" as const,
      label: "What if " + c.name + " is already complete?" })) : [],
    evidence: "Exact search across " + terms.length + " terms. The returned schedule also passed a separate prerequisite, capacity and availability check." };
}
