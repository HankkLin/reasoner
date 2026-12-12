import { z } from "zod";
import { benefitList, consistentLabels } from "./shared/benefits.ts";
import { policy } from "./shared/entitlements.ts";

const request = z.strictObject({
  domain: z.enum(["membership", "graduation", "peri", "bilt", "vert"]),
  text: z.string().min(1).max(1200)
});

type Expiry = "associated" | typeof policy;
type Clause = {
  original:string; meaning:string;
  kind:"facts"|"expiry"|"promise"|"renewal"|"grants"|"question";
};
export type Interpretation = {
  question?: { target: string; benefit: string };
  mappings?: { lifetime: string[]; recurring: string[] };
  text: string; supported: boolean; clauses: Clause[]; issues: string[];
  values: Record<string, string | number> & { target?: string; expiry?: Expiry };
};
const unsupported = (text: string, issue: string): Interpretation =>
  ({ text, supported: false, issues: [issue], clauses: [], values: {} });

const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const quantity = (s: string) => /^\d{1,4}$/.test(s) ? Number(s) : words.indexOf(s);
const months = "january february march april may june july august september october november december".split(" ");

function numericFacts(domain: string, text: string): Interpretation {
  const raw = text.toLowerCase().replace(/\s+/g, " ").trim().replace(/\.$/, "");
  const understood = (values: Interpretation["values"], meaning: string): Interpretation =>
    ({ text, supported: true, clauses: [{ original: text, meaning, kind:"facts" }], values, issues: [] });
  if (domain === "graduation") {
    const match = /^(?:i (?:want|need) to )?(?:graduate|finish) by ([a-z]+) (20\d\d)$/.exec(raw);
    if (match && months.includes(match[1])) return understood({ month: months.indexOf(match[1]) + 1, year: +match[2] }, "Graduation deadline");
  }
  if (domain === "peri") {
    const match = /^(?:place|assign) (\w+) students? (?:in|to) (\w+) slots?$/.exec(raw);
    if (match && quantity(match[1]) > 0 && quantity(match[2]) >= 0) {
      return understood({ students: quantity(match[1]), slots: quantity(match[2]) }, "One placement per student");
    }
  }
  if (domain === "bilt") {
    const match = /^(?:split|divide) \$?(\d{1,6}(?:\.\d\d?)?) (?:equally|evenly) (?:among|between) (\w+) people with a \$?(\d{1,6}(?:\.\d\d?)?) cap$/.exec(raw);
    if (match && quantity(match[2]) > 0 && +match[1] > 0) {
      return understood({ total: +match[1], people: quantity(match[2]), cap: +match[3] }, "Equal shares with a per-person cap");
    }
  }
  if (domain === "vert") {
    const match = /^(?:allow )?refunds within (\w+) days? of (purchase|delivery)$/.exec(raw);
    if (match && quantity(match[1]) >= 0) return understood({ days: quantity(match[1]), basis: match[2] }, "Refund period");
  }
  return unsupported(text, "Check the number, unit and dates. The full sentence must describe one supported rule.");
}

const renewal = /^(?:cancell?ation (?:only )?stops renewal|keep (?:paid )?access until (?:the )?(?:paid |billing )?period ends|(?:disabling|stopping) renewal (?:does not|doesn't) (?:end|remove) (?:paid )?access)$/;
const guarantee = /^(?:(?:keep|preserve|protect|do not (?:remove|revoke)|don't (?:remove|revoke)|never (?:remove|revoke)) (?:lifetime (?:course )?access(?: while its purchase is active)?|access paid for separately|independently purchased access|access from (?:other|separate) purchases))$/;
const prefix = /^(?:(?:when|if|once|after) )?(?:(?:the|my) )?([a-z][\w+-]{0,39})(?: subscription| membership| plan)? (?:expires|ends|runs out|lapses)[,:]? (.+)$/i;
const atExpiry = /^(?:at|on|upon|after) (?:the )?([a-z][\w+-]{0,39})(?:'s)? (?:expiration|expiry|period end)[,:]? (.+)$/i;
const suffix = /^(.+?) (?:when|once|after|if) (?:the )?([a-z][\w+-]{0,39})(?: subscription| membership| plan)? (?:expires|ends|runs out|lapses)$/i;
const action = /^(?:remove|revoke|drop|take away|strip) /;
const reserved = new Set([
  "it", "its", "my", "your", "plan", "that", "something", "subscription", "membership", "they", "their",
  "lifetime", "access", "user", "everything", "period", "this", "an", "the", "any", "all", "every", "either",
  "another", "each", "some", "both", "other", "none", "one", "which", "current", "active", "expired"
]);

function expiryClause(line: string, prior?: string): { target: string; expiry: Expiry } | undefined {
  // The marker below may only come from substituting an actual name.
  if (line.includes("@")) return;
  const leading = prefix.exec(line) ?? atExpiry.exec(line);
  const trailing = !leading && suffix.exec(line);
  const name = leading ? leading[1] : trailing ? trailing[2] : prior;
  if (!name || reserved.has(name.toLowerCase())) return;
  const target = name[0].toUpperCase() + name.slice(1);
  const raw = (leading ? leading[2] : trailing ? trailing[1] : line).toLowerCase();
  // Only references to the named plan can bind to this event.
  const phrase = raw.split(" ").map(word => {
    if (word === name.toLowerCase()) return "@";
    if (word === name.toLowerCase() + "-only") return "@-only";
    return word;
  }).join(" ");
  const benefits = phrase.replace(action, "");
  if (/^(?:don't|do not|never) (?:revoke|remove) (?:shared access|benefits still covered by another purchase)$/.test(phrase) ||
      /^keep shared benefits and (?:remove|revoke) @-only benefits$/.test(phrase)) {
    return { target, expiry: policy };
  }
  if (benefits === phrase) return;
  if (/^(?:(?:only|just) (?:the )?(?:@ grants|grants from @|benefits exclusive to @|access granted by @)|@-only (?:perks|benefits)|(?:its|@) benefits (?:only if no other purchase grants them|unless another active purchase grants them))$/.test(benefits)) {
    return { target, expiry: policy };
  }
  if (/^(?:(?:all |every )?(?:@ |its )?(?:benefits?|perks?|access)(?: (?:bundled|included) with @)?|everything (?:bundled|included) with @)$/.test(benefits)) {
    return { target, expiry: "associated" as const };
  }
}

// A colon introduces a list of benefit labels. Prose conditions and
// conjunctions stay unsupported so the reader can clarify their meaning.
const grantHeader=/^([a-z][\w+-]{0,39}) +grants *: *(.*)$/i;
const ambiguousNames=new Set([
  "after","also","always","and","any","before","but","cancel","cancelled","canceled",
  "ends","every","except","excluding","expires","for","from","if","includes","keep",
  "may","must","never","no","none","not","only","or","other","otherwise","plus","provided",
  "remove","revoke","should","sometimes","then","unless","until","when","whenever",
  "where","while","with","within","without"
]);

function writtenBenefits(raw:string) {
  const labels=benefitList(raw);
  if(!labels) return;
  for(const label of labels) {
    if(!/^[\p{L}\p{N}][\p{L}\p{N}\p{M}'’+ -]*$/u.test(label) ||
      label.toLowerCase().split(/[ -]+/).some(word=>ambiguousNames.has(word))) return;
  }
  return labels;
}

// A question may narrow the displayed answer, never the expiry action or
// the set of benefits checked. Bind it to the rule even when it comes first.
const queryEvent = /^(.+?) (?:when|after|once) (?:(?:the|my) )?([a-z][\w+-]{0,39})(?: subscription| membership| plan)? (?:expires|ends|runs out|lapses)\s*\?$/i;
const pluralQuery = /^(?:which benefits (?:stay|remain|will i keep)|what will i keep)$/i;
const queryFillers = new Set(["anything","everything","i","it","me","my","some","still","them","these","they","will","you","your"]);

function readQuestion(line:string) {
  const match=queryEvent.exec(line.replace(/^question: */i,""));
  if(!match || reserved.has(match[2].toLowerCase())) return;
  const [,query,target]=match;
  if (pluralQuery.test(query)) return {target,benefit:""};
  const name=/^will i (?:still )?(?:keep|have access to) (.+)$/i.exec(query)?.[1]
    ?? /^will (.+) (?:stay|remain)$/i.exec(query)?.[1];
  const labels=name && writtenBenefits(name);
  if (!labels || labels.length!==1) return;
  const benefit=labels[0];
  if (reserved.has(benefit.toLowerCase()) || benefit.toLowerCase().split(/[ -]+/).some(w=>queryFillers.has(w))) return;
  return {target,benefit};
}

export function parseRule(data: unknown): Interpretation {
  const validated = request.safeParse(data);
  if (!validated.success || !validated.data.text.trim()) return unsupported("", "Enter a rule of up to 1,200 characters.");
  const { domain, text } = validated.data;
  if (domain !== "membership") return numericFacts(domain, text);
  const parts = text.split(/[.;!\n]+|(?<=\?)\s+|,?\s+but\s+(?=(?:keep|preserve|protect)\s)/i).map(s => s.trim()).filter(Boolean);
  const clauses: Clause[] = [];
  const grants=new Map<string,string[]>();
  const issues: string[] = [];
  let question: Interpretation["question"];
  let target: string | undefined;
  let expiry: Expiry | undefined;
  for (const original of parts) {
    const named=grantHeader.exec(original);
    if (named) {
      const name=named[1], key=name.toLowerCase();
      const names=writtenBenefits(named[2]);
      if (!names) {
        issues.push("Check “" + original + "”. List 1 to 8 distinct benefit names with commas. Put any conditions in separate sentences.");
      } else if (grants.has(key)) {
        issues.push("Give one complete benefit list for " + name + ".");
      } else {
        grants.set(key,names);
        clauses.push({original,kind:"grants",meaning:name + " grants " + new Intl.ListFormat("en").format(names) + "."});
      }
      continue;
    }
    const line = original.replace(/[’‘]/g, "'").replace(/\s+/g, " ");
    const lower = line.toLowerCase();
    if (line.includes("?")) {
      const query=readQuestion(original.replace(/\p{Zs}+/gu," "));
      if (!query) {
        issues.push("Clarify “" + original + "”. Ask about one benefit or all benefits when the named plan expires.");
      } else if (question) {
        issues.push("Use one question at a time. You can still check all benefits.");
      } else {
        question=query;
        clauses.push({ original, kind:"question", meaning:query.benefit
          ? "Follow " + query.benefit + " through expiry. Check all benefits."
          : "Show which benefits stay when the plan expires." });
      }
    } else if (guarantee.test(lower)) {
      clauses.push({ original, kind:"promise", meaning: "Independent purchases should keep their benefits." });
    } else if (renewal.test(lower)) {
      clauses.push({ original, kind:"renewal", meaning: "Access continues to the end of the paid period." });
    } else {
      const rule = expiryClause(line, target);
      if (!rule) {
        issues.push("Clarify “" + original + "”. Name the membership, the expiry event and which grants to remove.");
        continue;
      }
      if ((target && target.toLowerCase() !== rule.target.toLowerCase()) || (expiry && expiry !== rule.expiry)) {
        issues.push("“" + original + "” conflicts with the earlier rule. Describe one membership and one expiry action.");
        continue;
      }
      target = rule.target;
      expiry = rule.expiry;
      clauses.push({ original, kind:"expiry", meaning: expiry === policy
        ? "Remove only grants from " + target + "." : "Remove all benefits associated with " + target + "." });
    }
  }
  if (!target || !expiry) issues.push("Include a clear expiry rule, such as “When Pro expires, remove all Pro benefits.”");
  if (target && question && question.target.toLowerCase()!==target.toLowerCase())
    issues.push("Your question names " + question.target + " but the rule ends " + target + ". Use the same plan in both.");
  let mappings: Interpretation["mappings"];
  if (target && grants.size) {
    const lifetime=grants.get("lifetime");
    const recurring=grants.get(target.toLowerCase());
    if (!lifetime || !recurring) issues.push("Provide both lists, such as “Lifetime grants: Course. " + target + " grants: Course, Chat.” You can also remove both lines and enter the benefits in review.");
    if ([...grants.keys()].some(key=>key!=="lifetime" && key!==target.toLowerCase()))
      issues.push("Use only Lifetime and " + target + " in these lists. Review other plans separately.");
    if (lifetime && recurring) {
      if (!consistentLabels([...lifetime,...recurring])) issues.push("Use matching capitalization for shared benefits.");
      if (!issues.length) mappings={ lifetime, recurring };
    }
  }
  return { text, clauses, issues, supported: !issues.length, ...(mappings && {mappings}),
    ...(!issues.length && question && target ? {question:{...question,target}} : {}),
    values: target && expiry ? { target, expiry } : {} };
}
