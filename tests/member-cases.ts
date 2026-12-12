import type { Membership } from "../server/membership.ts";

export function example(life = "Lifetime", pro = "Pro", benefit = "Course", extra = "Chat"): Membership {
  return {
    domain: "membership",
    facts: { products: [
      { id: life, kind: "one-time", benefits: [benefit] },
      { id: pro, kind: "subscription", benefits: [benefit, extra] }
    ] },
    confirmed: true,
    rules: { target: pro, expiry: "associated", renewal: "keep-until-expiry", guarantee: "preserve-active" },
    assumptions: ["one-user", "accurate-grants"],
    provenance: { source: "synthetic" }
  };
}
