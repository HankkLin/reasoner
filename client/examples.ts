export const examples = {
  membership: {
    name: "Membership access", source: "Whop", title: "Will lifetime access survive when Pro ends?",
    intro: "A student buys a course for life, then adds Pro. Both unlock the same course. Replay the rule to see what the student keeps.",
    rule: "When Pro expires, remove all Pro benefits. Keep lifetime course access while its purchase is active.",
    note: "Lifetime and Pro both grant the course. Ending one purchase should leave the other intact. Check which purchase supports each benefit before removing access.",
    detail: "One course, two purchases"
  },
  graduation: {
    name: "Graduation plan", source: "Degree planner", title: "Can I graduate by May 2027?",
    intro: "One course unlocks another. The next time each one runs could push graduation back by a year.",
    rule: "Take Foundations before Capstone. Foundations runs in fall 2027 and Capstone runs only in spring.",
    note: "A prerequisite must finish before the next course starts. Completing Foundations earlier can move the earliest possible graduation date.",
    detail: "A missing prerequisite"
  },
  string: {
    name: "Internship eligibility", source: "String", title: "Will my degree date qualify?",
    intro: "An internship has a graduation window. A single date can change whether a student qualifies.",
    rule: "Graduate in May 2027. The internship accepts graduates from December 2027 through May 2028.",
    note: "Both ends of the eligibility window count. A graduation date outside either end conflicts with the rule.",
    detail: "Two dates to reconcile"
  },
  bilt: {
    name: "Shared payment", source: "Bilt", title: "Can everyone pay an equal share?",
    intro: "Three friends want to split a $198 bill without crossing a payment cap.",
    rule: "Divide $198 equally among three people. Each payment is capped at $60.",
    note: "Each person needs to pay $66. Raising the cap or changing the total can make an equal split possible.",
    detail: "One bill, three limits"
  },
  peri: {
    name: "Student placements", source: "Peri", title: "Is there a slot for every student?",
    intro: "Seven students need placements. Each available opening can take one student.",
    rule: "Assign seven students to five slots, one student per slot.",
    note: "Two students would be left without a placement. Add openings or lower the number of students.",
    detail: "More students than seats"
  },
  netlify: {
    name: "Plan renewal", source: "Netlify", title: "Will a renewal honor the old rate?",
    intro: "An existing customer has a discount that should survive a change to the plan.",
    rule: "Keep a 20% discount on a $100 plan. The new renewal rule charges the full price.",
    note: "The promised rate depends on preserving the discount when billing renews.",
    detail: "A grandfathered discount"
  },
  vert: {
    name: "Refund window", source: "Vert", title: "When does the refund clock start?",
    intro: "A parcel takes days to arrive. Two interpretations of the refund policy can give different answers.",
    rule: "Allow refunds within 14 days of delivery. The proposed check counts from purchase.",
    note: "A delivery delay shortens the effective window if the clock starts at purchase. Both checks agree when the parcel arrives the same day.",
    detail: "Purchase or delivery date"
  }
} as const;
export type Scenario = keyof typeof examples;
export const ids = Object.keys(examples) as Scenario[];
