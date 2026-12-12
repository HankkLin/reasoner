import { z } from "zod";

const context = {
  confirmed: z.literal(true),
  assumptions: z.tuple([z.literal("local-illustration")]),
  provenance: z.strictObject({ source: z.literal("local") })
};
const month = z.string().regex(/^20\d\d-(0[1-9]|1[012])$/);
const date = z.iso.date().regex(/^20\d\d-/);
const money = z.int().min(0).max(99_999_999);
const count = z.int().min(1).max(500);
const input = z.discriminatedUnion("domain", [
  z.strictObject({ ...context, domain:z.literal("string"),
    facts:z.strictObject({degree:month}), rules:z.strictObject({first:month,last:month}) }),
  z.strictObject({ ...context, domain:z.literal("bilt"),
    facts:z.strictObject({totalCents:money.min(1),people:count}), rules:z.strictObject({capCents:money}) }),
  z.strictObject({ ...context, domain:z.literal("peri"),
    facts:z.strictObject({students:count}), rules:z.strictObject({slots:z.int().min(0).max(500)}) }),
  z.strictObject({ ...context, domain:z.literal("netlify"),
    facts:z.strictObject({priceCents:money.min(1),discount:z.int().min(0).max(100)}),
    rules:z.strictObject({preserve:z.boolean()}) }),
  z.strictObject({ ...context, domain:z.literal("vert"),
    facts:z.strictObject({purchase:date,delivery:date}),
    rules:z.strictObject({days:z.int().min(0).max(365),basis:z.enum(["purchase","delivery"])}) })
]);
export type Illustration = z.infer<typeof input>;
export type GalleryResult = {
  verdict:"Conflict" | "Possible" | "Unknown";
  supportingRules:string[];
  headline:string;
  explanation:string;
  evidence:string;
  witness:Record<string,string | number | null | number[][]>;
  metrics:[string,string][];
  repair?:{label:string;input:Illustration};
};
const usd = new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"});
const dollars = (cents:number) => usd.format(cents / 100);
const quantity = (n:number, unit:string) => n + " " + unit + (n === 1 ? "" : "s");
const monthName = new Intl.DateTimeFormat("en-US",{month:"long",year:"numeric",timeZone:"UTC"});
const dayName = new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
const day = (date:string) => dayName.format(new Date(date));
const period = (month:string) => monthName.format(new Date(month + "-01"));
const numberMonth = (month:string) => Number(month.slice(0,4))*12 + Number(month.slice(5));
const addDays = (iso:string, days:number) => new Date(Date.parse(iso) + days*86_400_000).toISOString().slice(0,10);
const scope = "Local illustration with hypothetical rules. ";
const unknown = (explanation:string):GalleryResult => ({
  verdict:"Unknown",headline:"Check the inputs",explanation,
  supportingRules:[],evidence:scope + "There is no complete case to check yet.",metrics:[],witness:{}
});

export function analyzeGallery(data:unknown):GalleryResult {
  const checked = input.safeParse(data);
  if (!checked.success) return unknown("Confirm all fields and use valid dates, whole counts and dollar amounts with at most two decimals.");
  const plan = checked.data;
  switch (plan.domain) {
    case "string": {
      const {degree} = plan.facts;
      const {first,last} = plan.rules;
      if (first > last) return unknown("The first eligible month must be on or before the last one.");
      const nearest = degree < first ? first : degree > last ? last : degree;
      const offsetMonths = numberMonth(degree) - numberMonth(nearest);
      return {
        verdict:offsetMonths ? "Conflict" : "Possible", supportingRules:["inclusive-graduation-window"],
        headline:offsetMonths ? quantity(Math.abs(offsetMonths),"month") + (offsetMonths < 0 ? " early" : " late") : "In the window",
        explanation:period(degree) + (offsetMonths ? " falls outside " : " meets ") +
          "the graduation requirement of " + period(first) + " through " + period(last) + ".",
        witness:{degree,offsetMonths,nearest}, metrics:[["Degree",period(degree)],["First eligible",period(first)],["Last eligible",period(last)]],
        evidence:scope + "Both end months count. Only the month of the degree is checked. Other internship criteria are outside this example.",
        repair:offsetMonths ? {label:"Try " + period(nearest),input:{...plan,facts:{degree:nearest}}} : undefined
      };
    }
    case "bilt": {
      const {totalCents,people} = plan.facts;
      const {capCents} = plan.rules;
      const remainderCents = totalCents % people;
      const shareCents = remainderCents ? null : totalCents / people;
      const overCents = shareCents === null ? null : Math.max(0,shareCents - capCents);
      const repairShare = shareCents ?? Math.max(1,Math.min(capCents,Math.floor(totalCents/people)));
      const fixedTotal = repairShare * people;
      const fixedCap = Math.max(capCents,repairShare);
      const conflict = !!remainderCents || !!overCents;
      return {
        verdict:conflict ? "Conflict" : "Possible", supportingRules:["equal-whole-cents","payment-cap"],
        headline:shareCents === null ? quantity(remainderCents,"cent") + " left over" : dollars(shareCents) + " each",
        explanation:shareCents === null ? "Paying " + dollars(Math.floor(totalCents/people)) + " each leaves " +
          dollars(remainderCents) + " unpaid. No equal split uses whole cents." :
          overCents ? "Each payment is " + dollars(overCents) + " above the " + dollars(capCents) + " limit."
            : "Every share fits the " + dollars(capCents) + " limit. The payments add up to " + dollars(totalCents) + ".",
        evidence:scope + "Divide the bill in cents. Any remainder breaks equal payment. Otherwise each share must be at or below the cap.",
        witness:{shareCents,overCents,remainderCents}, metrics:[["Bill",dollars(totalCents)],["Payers",String(people)],["Limit each",dollars(capCents)]],
        repair:conflict ? {label:remainderCents ? "Try a " + dollars(fixedTotal) + " bill" + (fixedCap !== capCents ? " and a " + dollars(fixedCap) + " cap" : "")
          : "Raise cap to " + dollars(fixedCap), input:{...plan,facts:{totalCents:fixedTotal,people},rules:{capCents:fixedCap}}} : undefined
      };
    }
    case "peri": {
      const {students} = plan.facts;
      const {slots} = plan.rules;
      const placed = Math.min(students,slots), waiting = students-placed, empty = slots-placed;
      const assignments = Array.from({length:placed},(_,i)=>[i+1,i+1]);
      return {
        verdict:waiting ? "Conflict" : "Possible", supportingRules:["one-student-per-slot"],
        headline:waiting ? quantity(waiting,"student") + " waiting" : "Everyone placed",
        explanation:quantity(students,"student") + " for " + quantity(slots,"slot") + ". " +
          (waiting ? "Each opening can take one person. The last " + (waiting === 1 ? "student needs" : waiting + " students need") + " a place."
            : empty ? quantity(empty,"slot") + (empty === 1 ? " stays" : " stay") + " open." : "Every seat is filled once."),
        evidence:scope + "Every student can take any opening. Pair each student with the next free slot in order. No slot can be reused.",
        witness:{placed,waiting,empty,assignments}, metrics:[["Placed",String(placed)],["Waiting",String(waiting)],["Open",String(empty)]],
        repair:waiting ? {label:"Add " + quantity(waiting,"slot"),input:{...plan,rules:{slots:students}}} : undefined
      };
    }
    case "netlify": {
      const {priceCents,discount} = plan.facts;
      // Apply the percentage to the final price and round only once, in integer cents.
      const promisedCents = Math.floor((priceCents*(100-discount)+50)/100);
      const renewalCents = plan.rules.preserve ? promisedCents : priceCents;
      const extraCents = renewalCents - promisedCents;
      return {
        verdict:extraCents ? "Conflict" : "Possible",supportingRules:["preserve-promised-rate"],
        headline:extraCents ? dollars(extraCents) + " extra" : "Rate honored",
        explanation:extraCents ? "Renewal at " + dollars(renewalCents) + " drops the " + discount + "% discount. The promised charge is " + dollars(promisedCents) + "."
          : "The " + dollars(renewalCents) + " renewal matches the promised price after the " + discount + "% discount.",
        evidence:scope + "Multiply the list price by the percentage remaining after the discount. Round the final charge to the nearest cent, with half a cent rounding up. Taxes and fees are excluded.",
        witness:{promisedCents,renewalCents,extraCents}, metrics:[["List price",dollars(priceCents)],["Promised",dollars(promisedCents)],["Renewal",dollars(renewalCents)]],
        repair:extraCents ? {label:"Keep the " + discount + "% discount",input:{...plan,rules:{preserve:true}}} : undefined
      };
    }
    case "vert": {
      const {purchase,delivery} = plan.facts;
      const {days,basis} = plan.rules;
      if (delivery < purchase) return unknown("Delivery must be on or after purchase.");
      const promisedThrough = addDays(delivery,days);
      const proposedThrough = addDays(plan.facts[basis],days);
      const firstExcluded = addDays(proposedThrough,1);
      const candidate = firstExcluded > delivery ? firstExcluded : delivery;
      const example = candidate <= promisedThrough ? candidate : null;
      return {
        verdict:example ? "Conflict" : "Possible", supportingRules:["refund-from-delivery","inclusive-deadline"],
        headline:example ? day(example) : "Deadlines match",
        explanation:example ? "A request on this day qualifies under the delivery promise. Counting from purchase would reject it."
          : "Both checks accept requests from delivery through " + day(promisedThrough) + ".",
        evidence:scope + "Use calendar days, including the last day. Start with the first day after the proposed deadline or the delivery day, whichever is later. A request by the promised deadline separates the two rules.",
        witness:{promisedThrough,proposedThrough,example}, metrics:[["Delivery",day(delivery)],["Promised until",day(promisedThrough)],["Proposed until",day(proposedThrough)]],
        repair:example ? {label:"Count from delivery",input:{...plan,rules:{days,basis:"delivery"}}} : undefined
      };
    }
  }
}
