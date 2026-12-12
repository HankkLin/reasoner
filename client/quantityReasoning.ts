import type {Receipt} from "../server/shared/evidence.ts";
import type {PolicyModel} from "../server/shared/policy.ts";

type Step={kind:"fact"|"rule"|"exception"|"comparison";title:string;body:string;ids:number[];calculation?:string[]};
const words="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
function count(token:string){
  const n=/^\d+$/.test(token)?Number(token):words.indexOf(token.toLowerCase());
  return Number.isSafeInteger(n)&&n>0?n:undefined;
}
const nights=(n:number)=>n+(n===1?" night":" nights");

// Match the entire cited limit. A partial match could drop a condition
// such as "unless approved" or an entirely different time period.
function nightLimit(quote:string){
  const source=quote.trim().replace(/\s+/g," ").toLowerCase();
  const prefix=/^(?:(?:no guest may|(?:overnight )?guests may not) stay (?:more|longer) than|(?:overnight )?guests may stay (?:for )?(?:a maximum of|up to|at most)) /.exec(source);
  if(!prefix)return;
  const match=/^(\w+) (consecutive nights?|nights? per week(?: \(sunday through saturday\))?)(?:,? even with ((?:written )?approval))?\.?$/.exec(source.slice(prefix[0].length));
  if(!match)return;
  const [,amount,period,approval]=match;
  const maximum=count(amount);
  if(!maximum)return;
  return {maximum,weekly:period.includes("week"),weekdays:period.includes("sunday"),approval};
}

function requested(model:PolicyModel,id:number,limit:NonNullable<ReturnType<typeof nightLimit>>){
  const fact=model.facts[id-1].toLowerCase();
  const measure=model.measures?.find(m=>m.cuts.some(c=>c.id===id));
  if(measure){
    const {value,label,cuts}=measure;
    if(value===null||!cuts.some(c=>c.id===id&&c.minimum===limit.maximum+1))return;
    // The displayed premise must agree with the direction and units of the cut.
    const threshold=/^(?:(?:the )?(?:proposed )?(?:guest )?stay (?:includes|is) )?(at least|more than|over) (\w+) (consecutive )?nights?( in (?:one|a|the same) (?:policy )?week)?\.?$/.exec(fact);
    if(!threshold||count(threshold[2])!==limit.maximum+Number(threshold[1]==="at least"))return;
    if(threshold[3]&&limit.weekly||threshold[4]&&!limit.weekly)return;
    if(!/\bnights?\b/i.test(label))return;
    if(limit.weekly){
      if(!/\bweek(?:ly)?\b/i.test(label))return;
      if(limit.weekdays&&!/\bSunday[ -]through[ -]Saturday\b/i.test(label))return;
    }else if(!/\bconsecutive nights?\b/i.test(label)||/\bweek(?:ly)?\b/i.test(label))return;
    return value;
  }
  // Older reviews record the exact length of a single stay as a fact.
  // A threshold ("at least four") cannot supply the actual count.
  if(limit.weekly)return;
  const match=/^(?:your guest would stay|(?:your|the|this) stay is) (?:for )?(\w+) (?:consecutive )?nights?(?: in a row)?\.?$/.exec(fact);
  return match&&count(match[1]);
}

/** Describe a direct, checked prohibition. All other proofs use the general chain. */
export function quantityReasoning(model:PolicyModel,{answer}:Receipt){
  if(answer.verdict!=="no"||answer.steps.length!==1||model.ask<=model.facts.length)return;
  const [id]=answer.steps,rule=model.rules[id-1];
  if(rule.kind!=="rule"||rule.then!==-model.ask||rule.when.length!==1)return;
  const [fact]=rule.when;
  if(fact<1||fact>model.facts.length||!model.given.includes(fact))return;
  const limit=nightLimit(rule.quote);
  if(!limit)return;
  const value=requested(model,fact,limit);
  if(!value||value<=limit.maximum)return;
  const {maximum,weekly,weekdays,approval}=limit;
  const outcome=model.outcomes[model.ask-model.facts.length-1];
  if(!/^(?:the|this|the proposed) stay is (?:allowed|permitted)\.?$/i.test(outcome)){
    const exact=/^the guest may stay the proposed (\w+) (?:consecutive )?nights?( in the same week)?\.?$/i.exec(outcome);
    if(!exact||count(exact[1])!==value||!!exact[2]!==weekly)return;
  }
  const duration=(words[value]??value)+" nights"+(weekly?" in the same week":" in a row");
  const period=weekly?" per week"+(weekdays?" (Sunday through Saturday)":""):" in a row";
  const steps:Step[]=[
    {kind:"fact",title:"Your proposed stay",body:"Your guest would stay "+duration+".",ids:[]},
    {kind:"rule",title:weekly?"The weekly limit":"The maximum stay",
      body:"Guests may stay at most "+nights(maximum)+period+".",ids:[id]}
  ];
  if(approval)steps.push({kind:"exception",title:"Check the exception",ids:[id],
    body:"Even with "+approval+", the "+maximum+"-night limit still applies."});
  steps.push({kind:"comparison",title:"Compare the two",body:"",ids:[id],calculation:[
    nights(value)+" requested",nights(maximum)+" at most",nights(value-maximum)+" over the limit"
  ]});
  return {steps,conclusion:"The proposed stay exceeds the "+(weekly?"weekly ":"")+"limit"+(approval?", even with "+approval:"")+"."};
}
