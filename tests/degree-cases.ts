import type { DegreePlan, Requirement } from "../server/graduation.ts";

export function course(id: string, offered: number[] | null, requires: string[] = [], completed = false): Requirement {
  return { id, name: id, offered, requires, completed };
}
export function plan(courses = [course("Foundations", [1]), course("Capstone", [0,2], ["Foundations"])],
  capacity = 2, target = 0, count = 3): DegreePlan {
  return { domain: "graduation", confirmed: true, assumptions: ["strict-prerequisites", "listed-offerings"],
    provenance: {source:"local"}, rules: {capacity, target},
    facts: { courses, terms: Array.from({length:count}, (_, i) => ({
      season: i%2 ? "Fall" as const : "Spring" as const, year: 2027 + Math.floor(i/2)
    })) } };
}

// Assign each incomplete course a term independently. Filter complete assignments,
// without using the production search's masks, pruning, validator or ordering.
export function bruteForce(input: DegreePlan): number | null {
  const { courses } = input.facts;
  const assigned = new Map<string, number>();
  let minimum: number | null = null;
  function tryAssignment(next: number) {
    if (next < courses.length) {
      const c = courses[next];
      for (const slot of c.completed ? [-1] : c.offered!) {
        assigned.set(c.id, slot);
        tryAssignment(next+1);
      }
      return;
    }
    const slots = [...assigned.values()];
    if (slots.some(t => t >= 0 && slots.filter(s => s === t).length > input.rules.capacity)) return;
    if (courses.some(c => !c.completed && c.requires.some(r => assigned.get(r)! >= assigned.get(c.id)!))) return;
    const end = Math.max(-1, ...slots);
    if (minimum === null || end < minimum) minimum = end;
  }
  tryAssignment(0);
  return minimum;
}
