import type { ReactNode } from "react";
import { findPhrases, type Excerpt } from "./document.ts";
import type { Interpretation } from "../server/language.ts";
import { Dialog, Mark } from "./Controls.tsx";

const role = {
  grants:"Purchase benefits", promise:"Access promise", expiry:"Expiry action",
  question:"Your question", renewal:"Cancellation", facts:"Facts"
} as const;

export function Proposal({draft,questionOnly,excerpt,children}:{
  draft:string; questionOnly:boolean; excerpt?:Excerpt; children:ReactNode;
}){
  // The picker prefixes the selected paragraphs with exactly one question.
  // The last line may be supplied later. Never attribute it to the file.
  const added=excerpt?.addedList;
  const source=added ? draft.slice(0,-added.length-1) : draft;
  const manual=added && <p data-added-list><strong>Added by you</strong> · {added}</p>;
  const split=excerpt?.withQuestion ? source.indexOf("\n") : -1;
  if(excerpt && split>0) return <><div className="paired-sources">
    <div>
      <div className="proposal-head"><span className="eyebrow">Your question</span></div>
      <div className="quote"><Mark size={18}/><span data-asked>{source.slice(0,split)}</span></div>
    </div>
    <div>
      <div className="proposal-head">
        <span className="eyebrow">Selected text</span>
        <span className="selected-rule">{excerpt.lines}</span>
        {children}
      </div>
      <div className="quote" data-selected>
        {source.slice(split+1).split("\n\n").map((text,i)=><p key={i}>{text}</p>)}
      </div>
    </div>
  </div>{manual}</>;
  return <>
    <div className="proposal-head">
      <span className="eyebrow">{questionOnly?"Your question":added?"Selected text":"Your proposal"}</span>
      {children}
    </div>
    <div className="quote"><Mark size={18}/><span data-selected={added?true:undefined}>{source}</span></div>
    {manual}
  </>;
}

// Mark only the quoted clause, even when the guidance itself says “If”.
// The exact words, spelling and punctuation of the warning stay readable.
export function RuleIssue({message,quote}:{message:string;quote?:{at:number;end:number}}) {
  if(!quote) return <p>{message}</p>;
  const hits=findPhrases([{text:message.slice(quote.at,quote.end)}],"");
  let previous=0;
  const words:ReactNode[]=[];
  for(const hit of hits) {
    const at=quote.at+hit.at,end=quote.at+hit.end;
    words.push(message.slice(previous,at),<mark key={at}>{message.slice(at,end)}</mark>);
    previous=end;
  }
  return <p>{words}{message.slice(previous)}</p>;
}

export function Reading({parsed,addedList,unlisted,changes,close}:{
  parsed:Interpretation; addedList?:string; unlisted:boolean; changes:string[]; close:()=>void;
}){
  const has=(kind:string)=>parsed.clauses.some(c=>c.kind===kind);
  return <Dialog title="How this was read" close={close}>
    <div className="reading">
      <p>Compare your words with the rule Asterisk will test. You can change the action and benefits before confirming.</p>
      <ol>
        {parsed.clauses.map((c,i)=><li data-clause={c.kind} key={i}>
          <span className="eyebrow">{role[c.kind]}{addedList===c.original+"." && " · Added by you"}</span>
          <blockquote>“{c.original}”</blockquote>
          <p>{c.meaning}</p>
        </li>)}
      </ol>
      {changes.length>0 && <section data-overrides>
        <h3>Changed in review</h3>
        <ul>{changes.map((s,i)=><li key={i}>{s}</li>)}</ul>
      </section>}
      <h3>Assumptions</h3>
      <ul>
        <li>One customer holds the purchases. The benefit lists and expiry event are accurate.</li>
        {!has("grants") && <li>{unlisted
          ? "The text has no benefit lists. Enter or import both lists and confirm that they match the purchases."
          : "Sample benefits fill the initial lists. The replay uses the benefits you confirm."}</li>}
        {!has("renewal") && <li>Stopping renewal keeps access until the end of the paid period.</li>}
        {!has("promise") && <li>Other active purchases should keep their benefits.</li>}
      </ul>
      <p className="caption">The local parser covers one membership expiry. A proof of the removal operation cannot establish what the author intended.</p>
    </div>
  </Dialog>;
}
