import { z } from "zod";
import { competingLabels, ending, planToken, splitQuestion } from "./shared/questions.ts";
import { benefitList, consistentLabels } from "./shared/benefits.ts";
import { normalizeLabel, validLabel } from "./shared/labels.ts";
import { conditionHeadingLength, possibleCondition } from "./shared/conditions.ts";
import { policy } from "./shared/entitlements.ts";

const request = z.strictObject({
  domain: z.enum(["membership", "graduation", "peri", "bilt", "vert", "string", "netlify"]),
  text: z.string().min(1).max(1200)
});

type Expiry = "associated" | typeof policy;
type Question = {target:string;benefit:string};
type Clause = {
  original:string; meaning:string;
  kind:"facts"|"expiry"|"promise"|"renewal"|"grants"|"question";
};
export type Interpretation = {
  question?: Question;
  needsRule?: Question;
  needsList?: string;
  // The range inside each warning that quotes the user, excluding advice.
  conditionQuotes?: Record<number,{at:number;end:number}>;
  mappings?: { lifetime: string[]; recurring: string[] };
  text: string; supported: boolean; clauses: Clause[]; issues: string[];
  values: Record<string, string | number | boolean> & { target?: string; expiry?: Expiry };
};
const unsupported = (text: string, issue: string): Interpretation =>
  ({ text, supported: false, issues: [issue], clauses: [], values: {} });

const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const quantity = (s: string) => /^\d{1,4}$/.test(s) ? Number(s) : words.indexOf(s);
const months = "january february march april may june july august september october november december".split(" ");

const validDate = z.iso.date().regex(/^20\d{2}-/);
function monthKey(value:string) {
  const [name,year]=value.split(" ");
  const index=months.indexOf(name);
  if (index >= 0) return year + "-" + String(index+1).padStart(2,"0");
}

function numericFacts(domain: string, text: string): Interpretation {
  const raw = text.toLowerCase().replace(/\s+/g, " ").trim().replace(/[.?]$/, "");
  const understood = (values: Interpretation["values"], meaning: string): Interpretation =>
    ({ text, supported: true, clauses: [{ original: text, meaning, kind:"facts" }], values, issues: [] });
  if (domain === "graduation") {
    const match = /^(?:(?:i (?:want|need) to|can i) )?(?:graduate|finish) by ([a-z]+) (20\d\d)(?: with (?:up to|at most) (\w+) courses? per term)?$/.exec(raw);
    if (match && months.includes(match[1])) {
      const deadline={ month: months.indexOf(match[1])+1, year:+match[2] };
      if (!match[3]) return understood(deadline, "Graduation deadline");
      const capacity=quantity(match[3]);
      if (capacity>0 && capacity<=8) return understood({...deadline,capacity},"Graduation deadline and course limit");
    }
  }
  if (domain === "string") {
    const match = /^(?:i (?:will )?)?graduate in ([a-z]+ 20\d\d)\. the internship accepts graduates from ([a-z]+ 20\d\d) through ([a-z]+ 20\d\d)$/.exec(raw);
    if (match) {
      const [degree,first,last]=match.slice(1).map(monthKey);
      if (first && last && first>last) return unsupported(text,"Put the first eligible month before or in the same month as the last.");
      if (degree && first && last) return understood({degree,first,last},"Degree month and inclusive graduation window");
    }
  }
  if (domain === "peri") {
    const match = /^(?:can (?:i|we) )?(?:place|assign) (\w+) students? (?:in|to) (\w+) slots?(?:, one student per slot)?$/.exec(raw);
    if (match) {
      const students=quantity(match[1]), slots=quantity(match[2]);
      if (students>0 && students<=500 && slots>=0 && slots<=500)
        return understood({ students, slots }, "One placement per student");
    }
  }
  if (domain === "bilt") {
    const match = /^(?:can we )?(?:split|divide) \$?(\d{1,6}(?:\.\d\d?)?) (?:equally|evenly) (?:among|between) (\w+) (?:people|person)(?: with a \$?(\d{1,6}(?:\.\d\d?)?) cap|\. each payment is capped at \$?(\d{1,6}(?:\.\d\d?)?))$/.exec(raw);
    if (match && +match[1]>0) {
      const people=quantity(match[2]);
      if (people>0 && people<=500)
        return understood({ total: +match[1], people, cap: Number(match[3] ?? match[4]) }, "Equal shares with a per-person cap");
    }
  }
  if (domain === "netlify") {
    const match = /^keep (?:a |an )?(\d{1,3})% discount on a \$?(\d{1,6}(?:\.\d\d?)?) plan\. the (?:new )?renewal rule (charges the full price|keeps the discount)$/.exec(raw);
    if (match && +match[1]<=100 && +match[2]>0)
      return understood({discount:+match[1],price:+match[2],preserve:match[3]==="keeps the discount"},"Promised discount and proposed renewal");
  }
  if (domain === "vert") {
    const match = /^(?:purchased (20\d\d-\d\d-\d\d)\. delivered (20\d\d-\d\d-\d\d)\. )?(?:allow )?refunds within (\w+) days? of (purchase|delivery)(?:\. the proposed check counts from (purchase|delivery))?$/.exec(raw);
    if (match) {
      const [,purchase,delivery,amount,first,proposal]=match;
      const days=quantity(amount);
      if (purchase && (!validDate.safeParse(purchase).success || !validDate.safeParse(delivery).success || purchase>delivery))
        return unsupported(text,"Use real dates in YYYY-MM-DD format. Delivery must be on or after purchase.");
      if (proposal && first!=="delivery") return unsupported(text,"The example promises a window from delivery. State the proposed start separately.");
      if (days>=0 && days<=365)
        return understood({...(purchase && {purchase,delivery}),days,basis:proposal ?? first},"Proposed refund period against a delivery promise");
    }
  }
  return unsupported(text, "Check the numbers and dates. Use the complete example format, including each condition.");
}

const renewal = /^(?:cancell?ation (?:only )?stops renewal|keep (?:paid )?access until (?:the )?(?:paid |billing )?period ends|(?:disabling|stopping) renewal (?:does not|doesn't) (?:end|remove) (?:paid )?access)$/;
const guarantee = /^(?:(?:keep|preserve|protect|do not (?:remove|revoke)|don't (?:remove|revoke)|never (?:remove|revoke)) (?:lifetime (?:course )?access(?: while its purchase is active)?|access paid for separately|independently purchased access|access from (?:other|separate) purchases))$/;
const prefix = new RegExp("^(?:(?:when|if|once|after) )?(?:(?:the|my) )?"+ending+"[,:]? (.+)$","i");
const atExpiry = new RegExp("^(?:at|on|upon|after) (?:the )?("+planToken+")(?:['‘’]s)? (?:expiration|expiry|period end)[,:]? (.+)$","i");
const suffix = new RegExp("^(.+?) (?:when|once|after|if) (?:the )?"+ending+"$","i");
const reference = new RegExp("(?<!\\S)("+planToken+")(-only)?(?!\\S)","gi");
const action = /^(?:remove|revoke|drop|take away|strip) /;
const reserved = new Set([
  "it", "its", "my", "your", "plan", "that", "something", "subscription", "membership", "they", "their",
  "lifetime", "access", "user", "everything", "period", "this", "an", "the", "any", "all", "every", "either",
  "another", "each", "some", "both", "other", "none", "one", "which", "current", "active", "expired"
]);

function readPlan(token:string) {
  const quoted=token.startsWith('"') || token.startsWith("“");
  const name=quoted ? normalizeLabel(token.slice(1,-1)) : token[0].toUpperCase()+token.slice(1);
  const key=name.normalize("NFKC").toLowerCase();
  if(reserved.has(key)) return;
  if(quoted && (!validLabel(name) || !/^[\p{L}\p{N}][\p{L}\p{N}\p{M}'’&+_ -]*$/u.test(name) ||
    possibleCondition.test(key) || /\b(?:or|unless|while|until|after|when|only|without|except|provided|expires|ends)\b/u.test(key))) return;
  return name;
}

function expiryClause(line: string, prior?: string): { target: string; expiry: Expiry } | undefined {
  // The marker below may only come from substituting an actual name.
  if (line.includes("@")) return;
  const leading = prefix.exec(line) ?? atExpiry.exec(line);
  const trailing = !leading && suffix.exec(line);
  const target = leading ? readPlan(leading[1]) : trailing ? readPlan(trailing[2]) : prior;
  if (!target) return;
  const key=target.toLowerCase();
  const raw = leading ? leading[2] : trailing ? trailing[1] : line;
  // Compare complete names, never substrings such as Gold in Gold Plus.
  const phrase = raw.replace(reference,(part,token:string,only?:string)=>{
    if (readPlan(token)?.toLowerCase()===key) return only ? "@-only" : "@";
    if (part.toLowerCase()===key+"-only") return "@-only";
    return part;
  }).replace(/[’‘]/g,"'").toLowerCase();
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
const grantHeader=new RegExp("^("+planToken+") +grants *: *(.*)$","i");
const ambiguousNames=new Set([
  "after","also","always","and","any","before","but","cancel","cancelled","canceled",
  "ends","every","except","excluding","expires","for","from","if","includes","keep",
  "may","must","never","no","none","not","only","or","other","otherwise","plus","provided",
  "remove","revoke","should","sometimes","then","unless","until","when","whenever",
  "where","while","with","within","without"
]);

export function writtenBenefits(raw:string) {
  const labels=benefitList(raw);
  if(!labels) return;
  for(const label of labels) {
    const normalized=label.normalize("NFKC");
    if(!/^[\p{L}\p{N}][\p{L}\p{N}\p{M}'’+ -]*$/u.test(label) ||
      possibleCondition.test(normalized) ||
      normalized.toLowerCase().split(/[ -]+/).some(word=>ambiguousNames.has(word))) return;
  }
  return labels;
}

// A question may narrow the displayed answer, never the expiry action or
// the set of benefits checked. Bind it to the rule even when it comes first.
const queryFillers = new Set(["anything","everything","i","it","me","my","some","still","them","these","they","will","you","your"]);

function readQuestion(line:string) {
  const parts=splitQuestion(line);
  if(!parts) return;
  const target=readPlan(parts.plan);
  if(!target) return;
  if(!parts.name) return {target,benefit:""};
  const labels=writtenBenefits(parts.name);
  if (!labels || labels.length!==1) return;
  const benefit=labels[0];
  if (reserved.has(benefit.toLowerCase()) || benefit.toLowerCase().split(/[ -]+/).some(w=>queryFillers.has(w))) return;
  return {target,benefit};
}

// Only use this explanation for an unsupported question. A named benefit
// such as “Cancellation Toolkit” can still be followed at expiry.
const asksCancellation=/\b(?:cancel(?:s|l?ing|l?ed|lation)?|(?:stop(?:s|ping|ped)?|turn(?:s|ing|ed)? off|disabl(?:e[ds]?|ing)) (?:the |my )?(?:(?:automatic )?renewal|auto[ -]?renew(?:al)?))\b/i;

// Keep every word of a numbered condition and continue reading the
// sentences after it, including conflicting instructions.
function membershipClauses(text:string) {
  const breakAt=/[.;!\n]+|(?<=\?)\s+|,?\s+but\s+(?=(?:keep|preserve|protect)\s)/gi;
  const clauses:string[]=[];
  let start=0;
  while(start<text.length){
    breakAt.lastIndex=start+conditionHeadingLength(text.slice(start));
    const next=breakAt.exec(text);
    const clause=text.slice(start,next?.index).trim();
    if(clause) clauses.push(clause);
    if(!next) break;
    start=breakAt.lastIndex;
  }
  return clauses;
}

export function parseRule(data: unknown): Interpretation {
  const validated = request.safeParse(data);
  if (!validated.success || !validated.data.text.trim()) return unsupported("", "Enter a rule of up to 1,200 characters.");
  const { domain, text } = validated.data;
  if (domain !== "membership") return numericFacts(domain, text);
  const parts = membershipClauses(text);
  const clauses: Clause[] = [];
  const grants=new Map<string,string[]>();
  let invalidList=false;
  const issues: string[] = [];
  const conditionQuotes: NonNullable<Interpretation["conditionQuotes"]> = {};
  function reviewCondition(original:string,source:string,fallback:string,kind:"name"|"clause"="name") {
    if (!possibleCondition.test(source.normalize("NFKC"))) {
      issues.push(fallback);
      return;
    }
    const prefix=kind==="name" ? "Check “" : "“";
    const advice=kind==="name"
      ? "”. This may include a condition. Asterisk can’t decide access that depends on it. If it’s just a name, enter it in the benefit fields during review."
      : "” may change who keeps access. Asterisk can’t check this condition. Keep it in the policy and review its effect separately.";
    conditionQuotes[issues.length]={at:prefix.length,end:prefix.length+original.length};
    issues.push(prefix+original+advice);
  }
  let question: Interpretation["question"];
  let target: string | undefined;
  let expiry: Expiry | undefined;
  for (const original of parts) {
    const named=grantHeader.exec(original);
    if (named) {
      const name=named[1].toLowerCase()==="lifetime" ? "Lifetime" : readPlan(named[1]);
      if (!name) {
        invalidList=true;
        issues.push("Check “" + original + "”. Use Lifetime or the exact plan name from the expiry rule.");
        continue;
      }
      const key=name.toLowerCase();
      const names=writtenBenefits(named[2]);
      if (!names) {
        invalidList=true;
        reviewCondition(original,named[2],
          "Check “" + original + "”. List 1 to 8 distinct benefit names with commas. Put any conditions in separate sentences.");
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
      const query=readQuestion(original);
      if (!query && asksCancellation.test(line)) {
        issues.push("“"+original+"” In this replay, cancellation stops renewal. Access continues until the paid period ends. Ask what happens at expiry. If access can end immediately, keep that condition for separate review.");
      } else if (!query) {
        reviewCondition(original,original,
          "Clarify “" + original + "”. Ask about one benefit or all benefits when the named plan expires.");
      } else if (question) {
        issues.push("Use one question at a time. You can still check all benefits.");
      } else {
        question=query;
        clauses.push({ original, kind:"question", meaning:query.benefit
          ? "Follow " + query.benefit + " through expiry. Check all benefits."
          : "Show which benefits stay and which end at expiry." });
      }
    } else if (guarantee.test(lower)) {
      clauses.push({ original, kind:"promise", meaning: "Independent purchases should keep their benefits." });
    } else if (renewal.test(lower)) {
      clauses.push({ original, kind:"renewal", meaning: "Access continues to the end of the paid period." });
    } else {
      // Preserve apostrophes and reject embedded tabs inside quoted names.
      const rule = expiryClause(/["“”]/.test(original) ? original.replace(/\p{Zs}+/gu," ") : line, target);
      if (!rule) {
        reviewCondition(original,line,
          "Clarify “" + original + "”. Name the membership, the expiry event and which grants to remove.","clause");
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
  // A question can identify a plan without telling us how to revoke it.
  // Only an isolated question may start a new draft. Never drop an
  // exception, a purchase list or a second question to make it fit.
  if(question && !issues.length && clauses.length===1 && clauses[0].original===text.trim()){
    return {...unsupported(text,"What happens when "+question.target+" expires? Add the expiry rule and what each purchase unlocks."),
      clauses,needsRule:question};
  }
  if (!target || !expiry) issues.push(question
    ? "Include the rule that says which benefits to remove when "+question.target+" expires."
    : "Include a clear expiry rule, such as “When Pro expires, remove all Pro benefits.”");
  if (target && question && question.target.toLowerCase()!==target.toLowerCase())
    issues.push("Your question names " + question.target + " but the rule ends " + target + ". Use the same plan in both.");
  let mappings: Interpretation["mappings"];
  let needsList: string | undefined;
  if (target && grants.size && !invalidList) {
    const lifetime=grants.get("lifetime");
    const recurring=grants.get(target.toLowerCase());
    if ([...grants.keys()].some(key=>key!=="lifetime" && key!==target.toLowerCase()))
      issues.push("Use only Lifetime and " + target + " in these lists. Review other plans separately.");
    // A single valid list may be completed. Keep the draft unsupported
    // until the new clause has been included and the whole rule read again.
    if (!issues.length && grants.size===1 && (!lifetime || !recurring)) {
      needsList=lifetime ? target : "Lifetime";
      issues.push("Add what "+needsList+" grants. Keep any conditions in the proposal.");
    }
    if (lifetime && recurring) {
      const plan=/^[a-z][\w+-]{0,39}$/i.test(target)?target:"“"+target+"”";
      if (!consistentLabels([...lifetime,...recurring])) issues.push("Use matching capitalization for shared benefits.");
      const source=clauses.find(c=>c.kind==="question")?.original;
      if(question && source && competingLabels(source,question.benefit,[...lifetime,...recurring]))
        issues.push("Your question could refer to two benefit names. Ask “Will "+question.benefit+" stay when "+plan+" expires?” or choose the exact name during review without a written question.");
      if (!issues.length) mappings={ lifetime, recurring };
    }
  }
  return { text, clauses, issues, supported: !issues.length, ...(mappings && {mappings}),
    ...(Object.keys(conditionQuotes).length && {conditionQuotes}),
    ...(needsList && {needsList}),
    ...(!issues.length && question && target ? {question:{...question,target}} : {}),
    values: target && expiry ? { target, expiry } : {} };
}
