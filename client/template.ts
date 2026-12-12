import "./validation.ts";
import { parseRule, writtenBenefits } from "../server/language.ts";
import { benefitList, consistentLabels } from "../server/shared/benefits.ts";
import { normalizeLabel, validLabel } from "../server/shared/labels.ts";

export type RuleFields = {
  plan:string; lifetime:string; recurring:string; focus:string;
  expiry:""|"associated"|"membership-only-v1";
};
type Proposal = {choices:string[]; text?:string; issue?:string; invalid?:(keyof RuleFields)[]};

const planLabel=(name:string)=>/^[A-Z][\w+-]{0,39}$/.test(name) ? name : '"'+name+'"';

// Never shorten input or silently turn part of a name into a new clause.
// Only offer a draft that the checker can read back as exactly these fields.
export function composeRule(fields:RuleFields,originalQuestion?:string):Proposal {
  const {expiry,focus}=fields;
  const lifetime=benefitList(fields.lifetime);
  const recurring=benefitList(fields.recurring);
  const choices=[...new Set([...(lifetime??[]),...(recurring??[])])];
  const stop=(issue:string,...invalid:(keyof RuleFields)[])=>({choices,issue,invalid});
  if(!expiry) return stop("Choose what the policy does at expiry.","expiry");
  if(fields.plan.length>128) return stop("Use a plan name up to 64 characters.","plan");
  const name=normalizeLabel(fields.plan.trim());
  const plan=planLabel(name);
  const removal=expiry==="associated" ? "all "+plan+" benefits." : "only "+plan+" grants.";
  const rule="When "+plan+" expires, remove "+removal;
  const check=(text:string)=>parseRule({domain:"membership",text});
  const event=check(rule);
  if(!validLabel(name) || !event.supported || event.values.target!==name ||
    event.values.expiry!==expiry || event.clauses.length!==1)
    return stop("Use one plan name up to 64 characters, such as Gold Plus. Leave out the quotation marks and keep Lifetime for the separate purchase.","plan");
  if(!lifetime || !recurring) {
    const missing:(keyof RuleFields)[]=[];
    if(!lifetime)missing.push("lifetime");
    if(!recurring)missing.push("recurring");
    return stop("List 1 to 8 distinct benefits per purchase, up to 64 characters each. Separate them with commas.",...missing);
  }
  if(!consistentLabels(choices))
    return stop("Use matching capitalization for shared benefits.","lifetime","recurring");
  const unclear:(keyof RuleFields)[]=[];
  if(!writtenBenefits(fields.lifetime))unclear.push("lifetime");
  if(!writtenBenefits(fields.recurring))unclear.push("recurring");
  if(unclear.length) return stop("Use simple benefit names here. If a condition affects access, include it in the proposed rule. You can enter other names during review.",...unclear);
  const lines=["Lifetime grants: "+lifetime.join(", ")+".",plan+" grants: "+recurring.join(", ")+".",rule];
  if(originalQuestion!==undefined){
    const request=check(originalQuestion).needsRule;
    if(!request || request.target!==name || request.benefit!==focus)
      return stop("Return to the editor and check the original question.");
    lines.unshift(originalQuestion);
  } else {
    lines.push("Keep lifetime access.");
    if(focus) lines.push("Will "+focus+" stay when "+plan+" expires?");
  }
  const text=lines.join("\n");
  if(text.length>1200) return stop("This draft exceeds 1,200 characters. Use shorter names without dropping any conditions.");
  if(focus && !choices.includes(focus))
    return originalQuestion!==undefined
      ? stop("“"+focus+"” is missing from the lists. Check the purchase details or revise your question.","lifetime","recurring")
      : stop("“"+focus+"” is missing from the lists. Choose another benefit or all benefits.","focus");
  const parsed=check(text);
  if(originalQuestion!==undefined && parsed.question?.benefit!==focus)
    return stop(parsed.issues[0]??"Check the benefit names in your question and both lists.","lifetime","recurring");
  if(focus && parsed.question?.benefit!==focus)
    return stop("Choose all benefits, then select the benefit during review. This name is unclear in a written question.","focus");
  if(!parsed.supported || parsed.clauses.length!==lines.length || parsed.values.target!==name ||
    parsed.values.expiry!==expiry || JSON.stringify(parsed.mappings)!==JSON.stringify({lifetime,recurring}))
    return stop("The draft doesn’t match all your entries. Check the wording or type a rule directly.");
  return {choices,text};
}

type Addition = {text:string; line:string; issue?:never} | {issue:string; text?:never; line?:never};

export function addBenefits(draft:string,purchase:string,value:string):Addition {
  const check=(text:string)=>parseRule({domain:"membership",text});
  const before=check(draft);
  if(before.needsList!==purchase) return {issue:"Review the original rule and purchase lists."};
  const names=writtenBenefits(value);
  if(!names) return {issue:"Use 1 to 8 distinct names separated by commas. Put conditions in the proposal."};
  const line=planLabel(purchase)+" grants: "+names.join(", ")+".";
  const text=draft+"\n"+line;
  if(text.length>1200) return {issue:"The draft would exceed 1,200 characters. Shorten it without dropping conditions."};
  const after=check(text);
  const list=purchase==="Lifetime" ? after.mappings?.lifetime : after.mappings?.recurring;
  if(!after.supported || after.clauses.length!==before.clauses.length+1 ||
    after.values.target!==before.values.target || after.values.expiry!==before.values.expiry ||
    JSON.stringify(list)!==JSON.stringify(names))
    return {issue:after.issues[0]??"Check the new list and the original wording."};
  return {text,line};
}
