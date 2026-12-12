import "./validation.ts";
import { parseRule } from "../server/language.ts";
import { analyzeCombinations } from "../server/combinations.ts";
import { analyzeDegree } from "../server/graduation.ts";
import { analyzeGallery } from "../server/gallery.ts";
import { applyChange, reviewMembership } from "../server/shared/review.ts";
import type { Check } from "./api.ts";

// Only pure, local calculations are available in the file. There is no
// health endpoint, catalog, feedback store or proof provider to impersonate.
const replay = (input: unknown) => reviewMembership(input).result;

function check(path: Check, input: unknown) {
  switch (path) {
    case "parse": return parseRule(input);
    case "combinations": return analyzeCombinations(input);
    case "repair": return applyChange(input, replay);
    case "analyze": {
      const domain = (input as {domain?:unknown} | null)?.domain;
      if (domain === "graduation") return analyzeDegree(input);
      if (domain === "membership") return replay(input);
      return analyzeGallery(input);
    }
  }
}

export async function calculate<T>(path: Check, input: unknown): Promise<T> {
  // Match the JSON boundary of the server, including omission of undefined
  // fields, and keep edits to the original draft independent of the reply.
  const result = await check(path, JSON.parse(JSON.stringify(input)));
  return JSON.parse(JSON.stringify(result));
}
