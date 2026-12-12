import "./validation.ts";
import { analyzeDegree, type DegreePlan } from "../server/graduation.ts";
import { analyzeGallery, type Illustration } from "../server/gallery.ts";
import { parseRule } from "../server/language.ts";
import { equal } from "./receipts.ts";

// Recompute deterministic examples against the tab's current inputs. This
// detects mismatched replies and repairs. It uses the same algorithms as
// the server, so separate oracle tests still establish their correctness.
export function matchesExample(input: DegreePlan | Illustration, reply: unknown) {
  const expected = input.domain === "graduation" ? analyzeDegree(input) : analyzeGallery(input);
  // Serialize the expected value as the endpoint does (omit undefined repairs).
  return equal(JSON.parse(JSON.stringify(expected)), reply);
}

export function matchesReading(domain: string, text: string, reply: unknown) {
  return equal(parseRule({domain, text}), reply);
}

// Only a standalone question can accompany a new policy. Preserve the
// same checks as the review screen without sending the draft anywhere.
export function standaloneQuestion(text:string) {
  return parseRule({domain:"membership",text}).needsRule;
}

export { alternatives } from "./alternatives.ts";
