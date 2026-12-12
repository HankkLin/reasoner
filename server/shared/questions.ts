import { normalizeLabel } from "./labels.ts";

// Reuse the same plan token in grants, expiry actions and questions.
// Quotation marks enclose a multiword name, never an entire clause.
export const planToken=/(?:[a-z][\w+-]{0,39}|"[^"“”]{1,128}"|“[^"“”]{1,128}”)/.source;
export const ending="("+planToken+")(?: subscription| membership| plan)? (?:expires|ends|runs out|lapses)";
const event="(?:when|after|once) (?:(?:the|my) )?"+ending;
const eventFirst=new RegExp("^"+event+",? (.+?)\\s*\\?$","i");
const eventLast=new RegExp("^(.+?) "+event+"\\s*\\?$","i");

// The example concerns one person. Never interpret a group as that person.
const customer="(?:a|the|my) (?:customer|student|member|subscriber)";
const future="will (?:i|"+customer+")";
const present="(?:do i|does "+customer+")";
const ask="(?:"+future+"|"+present+")";
const all=new RegExp("^(?:which benefits (?:stay|remain|end)|(?:which benefits|what) "+ask+" (?:keep|lose)"+
  "|what (?:do they|"+ask+") get to keep|will lifetime access survive)$","i");
const keepOrLose="(?:"+ask+" (?:(?:still )?(?:get to )?keep|lose)|what happens to)";
const access=new RegExp("^(?:"+keepOrLose+"|"+ask+" (?:still )?have) access to (.+)$","i");
const named=new RegExp("^"+keepOrLose+" (.+)$","i");
const available=new RegExp("^(?:can (?:i|"+customer+")|"+future+" (?:still )?be able to) (?:still )?access (.+)$","i");
const person=/^(?:(?:a|the|my) )?(?:student|customer|member|subscriber)s?$/i;
const stay=/^will (.+?) (?:still )?(?:stay|remain|(?:be|remain) available)$/i;

// Split the wording only. The parser still validates the plan and benefit
// and checks the rest of the policy, including every other clause.
export function splitQuestion(original:string) {
  const line=normalizeLabel(original).replace(/^question: */i,"");
  const first=eventFirst.exec(line), last=eventLast.exec(line);
  if (first && last) return;
  const plan=first?.[1] ?? last?.[2];
  const query=first?.[2] ?? last?.[1];
  if(!plan || !query)return;
  if(all.test(query))return {plan,name:"",accessPhrase:false};
  const through=access.exec(query);
  const name=through?.[1] ?? named.exec(query)?.[1] ?? available.exec(query)?.[1] ?? stay.exec(query)?.[1];
  if (!name || name.toLowerCase()==="access to" || (!through && person.test(name))) return;
  return {plan,name,accessPhrase:!!through};
}

// “Access to Workshop” could itself be a product label. Never guess
// between it and “Workshop” when both appear in the confirmed lists.
export function competingLabels(original:string,focus:string,names:string[]) {
  if(!focus || !splitQuestion(original)?.accessPhrase) return false;
  const lower=names.map(name=>name.toLowerCase());
  return lower.includes(focus.toLowerCase()) && lower.includes("access to "+focus.toLowerCase());
}
