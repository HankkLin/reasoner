import {z} from "zod";
import {limits,policyModel} from "./policy.ts";

export const modelName="gpt-5.4-mini";
export const payloadLimit=48000;
const literalName=z.string().regex(/^!?[A-Za-z][A-Za-z0-9_]{0,39}$/);
const term=z.strictObject({id:z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,39}$/),label:z.string().trim().min(1).max(limits.name)});
const pageNo=z.number().int().min(1).max(1000);
const note=z.string().trim().min(1).max(400);
export const proposalSchema=z.strictObject({
  facts:z.array(term).max(limits.facts),
  outcomes:z.array(term).max(limits.outcomes),
  rules:z.array(z.strictObject({
    when:z.array(literalName).max(limits.premises),
    then:literalName,kind:z.enum(["rule","scope"]),
    page:pageNo,quote:z.string().trim().min(1).max(limits.quote)
  })).max(limits.rules),
  given:z.array(literalName).max(limits.symbols),
  ask:z.string().max(41),
  assumptions:z.array(note).max(12),unresolved:z.array(note).max(30)
});
export const selection=z.strictObject({
  pages:z.array(z.strictObject({page:pageNo,text:z.string().min(1).max(payloadLimit)})).min(1).max(100),
  question:z.string().trim().max(800)
}).refine(p=>p.pages.every(page=>page.text.trim())&&
  new Set(p.pages.map(r=>r.page)).size===p.pages.length &&
  new TextEncoder().encode(JSON.stringify(p)).length<=payloadLimit,"Select a smaller, nonempty set of pages.");
export type Selection=z.infer<typeof selection>;

export function quoteIn(text:string,quote:string) {
  if(text.includes(quote))return quote;
  // Whitespace can change between PDF runs. Require the actual words and
  // punctuation to occur contiguously and restore the original spacing.
  const pattern=quote.trim().split(/\s+/).map(s=>s.replace(/[.*+?^{}$()|[\]\\]/g,"\\$&")).join("\\s+");
  return new RegExp(pattern,"u").exec(text)?.[0];
}

export function readProposal(input:Selection,value:unknown) {
  const p=proposalSchema.parse(value);
  const terms=[...p.facts,...p.outcomes];
  const lookup=new Map(terms.map((v,i)=>[v.id,i+1]));
  if(lookup.size!==terms.length) throw Error("Duplicate statement IDs");
  const number=(key:string)=>{
    const id=lookup.get(key.replace(/^!/,""));
    if(!id)throw Error("Unbound name");
    return key.startsWith("!")?-id:id;
  };
  if(!input.question&&(p.ask||p.given.length)) throw Error("A scan cannot assume the case to find.");
  if(!p.ask&&p.given.length)throw Error("Unscoped assumptions");
  const rules=p.rules.map(r=>{
    const page=input.pages.find(s=>s.page===r.page);
    const quote=page&&quoteIn(page.text,r.quote);
    if(!quote)throw Error("Missing source quote");
    return {page:r.page,quote,kind:r.kind,when:r.when.map(number),then:number(r.then)};
  });
  const model=policyModel.parse({facts:p.facts.map(x=>x.label),outcomes:p.outcomes.map(x=>x.label),
    given:p.given.map(number),ask:p.ask?number(literalName.parse(p.ask)):0,rules,unresolved:p.unresolved});
  const uncited=input.pages.filter(page=>!rules.some(r=>page.page===r.page)).map(p=>p.page);
  return {model,assumptions:p.assumptions,uncited};
}
