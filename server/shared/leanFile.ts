import type { Receipt } from "./evidence.ts";
import {certificate} from "./certificate.ts";

// No document text or names are interpolated, even as comments. The variable
// key is shown alongside the file. Executed reviews use only fixed binaries.
function prop(n:number) {
  return (n<0?"¬ ":"")+"p"+Math.abs(n);
}

export function application({input:p,answer:a,proof,numeric,fields,actions,ranges}:Receipt) {
  const rows=p.rules.map(r=>"    ⟨"+[r.id,JSON.stringify(r.when),r.then,r.scope].join(", ")+"⟩").join(",\n");
  const lines=[
    "open Asterisk",
    "",
    "-- Positive numbers assert a proposition, negative numbers negate it.",
    "-- Input order: counts of facts and outcomes, clauses, assumptions, question.",
    "-- Each clause lists its ID, conditions, conclusion and scope flag.",
    "def confirmed : Policy :=",
    "  ⟨"+p.facts+", "+p.outcomes+", [",
    rows,
    "  ], "+JSON.stringify(p.given)+", "+p.ask+"⟩",
    "",
    "#eval (Asterisk.inspect confirmed).verdict",
    "#eval (Asterisk.inspect confirmed).core",
    "#eval (Asterisk.inspect confirmed).examples"
  ];
  if(a.verdict==="undetermined"||a.verdict==="conditional"){
    lines.push("","-- Which additional observations would settle this question?",
      "#eval (Asterisk.inspect confirmed).forYes",
      "#eval (Asterisk.inspect confirmed).forNo");
  }
  if(proof)lines.push("",certificate({input:p,answer:a,numeric,fields,actions,ranges}).code);
  else if(a.steps.length) {
    const known=new Map<number,string>();
    const variables=Array.from({length:p.facts+p.outcomes},(_,i)=>"p"+(i+1));
    const args=p.given.map((n,i)=>{
      known.set(n,"given"+(i+1));
      return "    (given"+(i+1)+" : "+prop(n)+")";
    });
    const proof:string[]=[];
    for(const index of a.steps){
      const r=p.rules[index-1];
      args.push("    (rule"+index+" : "+[...r.when,r.then].map(prop).join(" → ")+")");
      proof.push("  have step"+index+" : "+prop(r.then)+" := "+
        ["rule"+index,...r.when.map(n=>known.get(n))].join(" "));
      known.set(r.then,"step"+index);
    }
    const goal=a.verdict==="yes"?p.ask:-p.ask;
    lines.push("","-- The implication chain reconstructed from the checked rule IDs.",
      "theorem derivedAnswer ("+variables.join(" ")+" : Prop)",...args,
      "    : "+prop(goal)+" := by",...proof,"  exact "+known.get(goal),"","#print axioms derivedAnswer");
  }
  return lines.join("\n")+"\n";
}

export function leanFile(receipt:Receipt) {
  return "-- Asterisk | Lean 4.36.0 | Input "+receipt.modelId+"\n"+
    receipt.logic+"\n\n"+application(receipt);
}
