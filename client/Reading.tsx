import type { Interpretation } from "../server/language.ts";
import { Dialog } from "./Controls.tsx";

const role = {
  grants:"Purchase benefits", promise:"Access promise", expiry:"Expiry action",
  question:"Your question", renewal:"Cancellation", facts:"Facts"
} as const;

export function Reading({parsed,changes,close}:{
  parsed:Interpretation; changes:string[]; close:()=>void;
}){
  const has=(kind:string)=>parsed.clauses.some(c=>c.kind===kind);
  return <Dialog title="How this was read" close={close}>
    <div className="reading">
      <p>Compare your words with the rule Asterisk will test. You can change the action and benefits before confirming.</p>
      <ol>
        {parsed.clauses.map((c,i)=><li data-clause={c.kind} key={i}>
          <span className="eyebrow">{role[c.kind]}</span>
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
        {!has("grants") && <li>Sample benefits fill the initial lists. The replay uses the benefits you confirm.</li>}
        {!has("renewal") && <li>Stopping renewal keeps access until the end of the paid period.</li>}
        {!has("promise") && <li>Other active purchases should keep their benefits.</li>}
      </ul>
      <p className="caption">The local parser covers one membership expiry. A proof of the removal operation cannot establish what the author intended.</p>
    </div>
  </Dialog>;
}
