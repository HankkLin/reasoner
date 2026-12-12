import type { PracticeCase } from "./practice.ts";
import { useState, type FormEvent } from "react";
import type { GalleryResult, Illustration } from "../server/gallery.ts";
import { Dialog, DialogTrigger, Icon, Mark, Interrupted } from "./Controls.tsx";
import { examples, ids } from "./examples.ts";
import { useDraft, type Fields as DraftFields } from "./Drafts.tsx";
import { useScenario } from "./useScenario.ts";
import { Sentence } from "./Sentence.tsx";
import "./cases.css";

type Id = Illustration["domain"];
const local: Pick<Illustration,"confirmed" | "assumptions" | "provenance"> = {
  confirmed:true, assumptions:["local-illustration"], provenance:{ source:"local" }
};
const initial: Record<Id, Illustration> = {
  string:{ ...local, domain:"string", facts:{degree:"2027-05"}, rules:{first:"2027-12",last:"2028-05"} },
  bilt:{ ...local, domain:"bilt", facts:{totalCents:19800,people:3}, rules:{capCents:6000} },
  peri:{ ...local, domain:"peri", facts:{students:7}, rules:{slots:5} },
  netlify:{ ...local, domain:"netlify", facts:{priceCents:10000,discount:20}, rules:{preserve:false} },
  vert:{ ...local, domain:"vert", facts:{purchase:"2027-03-01",delivery:"2027-03-06"}, rules:{days:14,basis:"purchase"} }
};
const condition = {
  string:"The internship accepts degrees awarded within the listed months, including both endpoints.",
  bilt:"Each person pays an equal share in whole cents. No payment can exceed the cap.",
  peri:"Each student needs one slot. Every slot can hold one student.",
  netlify:"An existing customer was promised the same percentage discount at renewal.",
  vert:"The customer was promised a refund window starting when the parcel arrives."
};

function Fields({plan,draft}:{plan:Illustration;draft?:DraftFields}) {
  function count(label:string, name:string, value:number, min=1, max=500) {
    return <label>{label}<input required type="number" name={name} defaultValue={draft?.[name] ?? value} min={min} max={max} step={1}/></label>;
  }
  function money(label:string, name:string, cents:number) {
    return <label>{label}<input required type="number" name={name} defaultValue={draft?.[name] ?? (cents/100).toFixed(2)}
      step="0.01" min={name === "cap" ? "0" : "0.01"} max="999999.99" inputMode="decimal"/></label>;
  }
  function date(label:string, name:string, value:string) {
    const month = value.length === 7;
    return <label>{label}<input required type={month ? "month" : "date"} name={name} defaultValue={draft?.[name] ?? value}
      min={month ? "2000-01" : "2000-01-01"} max={month ? "2099-12" : "2099-12-31"}/></label>;
  }
  switch (plan.domain) {
    case "string":return <>
      {date("Degree month","degree",plan.facts.degree)}
      {date("First eligible month","first",plan.rules.first)}
      {date("Last eligible month","last",plan.rules.last)}
    </>;
    case "bilt":return <>
      {money("Bill total (USD)","bill",plan.facts.totalCents)}
      {count("People","people",plan.facts.people)}
      {money("Cap per person (USD)","cap",plan.rules.capCents)}
    </>;
    case "peri":return <>
      {count("Students","students",plan.facts.students)}
      {count("Available slots","slots",plan.rules.slots,0)}
    </>;
    case "netlify":return <>
      {money("List price (USD)","price",plan.facts.priceCents)}
      {count("Original discount (%)","discount",plan.facts.discount,0,100)}
      <label>Renewal rule<select name="preserve" defaultValue={draft?.preserve ?? (plan.rules.preserve ? "keep" : "drop")}>
        <option value="drop">Charge the full price</option><option value="keep">Keep the discount</option>
      </select></label>
    </>;
    case "vert":return <>
      {date("Purchase date","purchase",plan.facts.purchase)}
      {date("Delivery date","delivery",plan.facts.delivery)}
      {count("Refund days","days",plan.rules.days,0,365)}
      <label>Proposed start<select name="basis" defaultValue={draft?.basis ?? plan.rules.basis}>
        <option value="purchase">Purchase</option><option value="delivery">Delivery</option>
      </select></label>
    </>;
  }
}

function readForm(id:Id,data:FormData):Illustration {
  const str = (key:string) => String(data.get(key));
  const cents = (key:string) => Math.round(Number(str(key))*100);
  switch (id) {
    case "string":return {...local,domain:id,facts:{degree:str("degree")},rules:{first:str("first"),last:str("last")}};
    case "bilt":return {...local,domain:id,facts:{totalCents:cents("bill"),people:+str("people")},rules:{capCents:cents("cap")}};
    case "peri":return {...local,domain:id,facts:{students:+str("students")},rules:{slots:+str("slots")}};
    case "netlify":return {...local,domain:id,facts:{priceCents:cents("price"),discount:+str("discount")},rules:{preserve:str("preserve")==="keep"}};
    case "vert":return {...local,domain:id,facts:{purchase:str("purchase"),delivery:str("delivery")},
      rules:{days:+str("days"),basis:str("basis")==="delivery" ? "delivery" : "purchase"}};
  }
}

function Outcome({result, change}:{result:GalleryResult; change:(input:Illustration)=>void}) {
  const [show, inspect] = useState(false);
  const {repair,verdict,witness} = result;
  const pairs = Array.isArray(witness.assignments) ? witness.assignments : undefined;
  return <section className={"workspace decision illustration " + verdict}>
    <div className="decision-head"><span className="eyebrow">{witness.example ? "First disputed request" : "Outcome"}</span>
      <span data-verdict>{verdict}</span></div>
    <h2 data-result>{result.headline}</h2>
    <p data-explanation>{result.explanation}</p>
    {pairs && Number(witness.placed) + Number(witness.waiting) <= 24 && <div className="placements" aria-hidden="true">
      {Array.from({length:pairs.length + Number(witness.waiting)},(_,i) =>
        <span className={i < pairs.length ? "seat" : "waiting"} key={i}>{i+1}</span>)}
    </div>}
    {!!result.metrics.length && <dl className="metrics">{result.metrics.map(([name,value]) =>
      <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}
    <div className="actions">
      {repair && <button className="primary" onClick={()=>change(repair.input)}>{repair.label}<Icon name="arrow"/></button>}
      <DialogTrigger className="hint" onClick={()=>inspect(true)}><Mark size={18}/>See evidence</DialogTrigger>
    </div>
    {show && <Dialog title="How this was checked" close={()=>inspect(false)}>
      <p>{result.evidence}</p>
      <div className="quote"><Mark size={18}/>{result.explanation}</div>
      {pairs && pairs.length > 0 && <details>
        <summary>Show {pairs.length} placement{pairs.length === 1 ? "" : "s"}</summary>
        <ul>{pairs.map(([student,slot])=><li key={student}>Student {student} → Slot {slot}</li>)}</ul>
      </details>}
      <p className="caption">Only the values shown here were checked. No external account was used.</p>
    </Dialog>}
  </section>;
}

export function CaseReview({id,practice}:{id:Id;practice?:PracticeCase}) {
  const {current,result,error,update,reset,undo,canUndo,retry,answerRef:output,prompt} = useScenario<Illustration,GalleryResult>(initial[id],practice);
  const [draft, store] = useDraft(id,"fields");
  const dirty=!!draft;
  function remember(e:FormEvent<HTMLFormElement>) {
    const fields:DraftFields={};
    new FormData(e.currentTarget).forEach((value,key)=>{fields[key]=String(value)});
    store(fields);
  }
  const [generation, refresh] = useState(0);
  function apply(action:()=>void) {
    action();
    store(undefined);
    refresh(i=>i+1);
  }
  function change(next:Illustration) {
    apply(()=>update(next));
    requestAnimationFrame(()=>output.current?.focus({preventScroll:false}));
  }
  function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (dirty) change(readForm(id,new FormData(e.currentTarget)));
  }
  return <>
    <div className="stage-heading planner-heading">
      <div>
        <span className="eyebrow"><span className="number">0{ids.indexOf(id)+1}</span>{examples[id].source} · Local illustration</span>
        <h1>{examples[id].title}</h1>
      </div>
      <div className="actions">
        <Sentence plan={current} practice={prompt} disabled={dirty} apply={next=>{if(next.domain===id)change(next)}}/>
        <button disabled={!dirty && !canUndo} onClick={()=>apply(dirty ? ()=>{} : undo)}>Undo</button>
        <button className="secondary" onClick={()=>apply(reset)}><Icon name="reset" size={16}/>Reset</button>
      </div>
    </div>
    <div className="planner case-grid" hidden={!!prompt}>
      <form className="workspace facts" key={generation} onChange={remember} onSubmit={submit}>
        <p>{condition[id]}</p>
        <div className="case-fields"><Fields plan={current} draft={draft}/></div>
        <button className="secondary" disabled={!dirty}>Recalculate<Icon name="arrow"/></button>
      </form>
      <div data-answer tabIndex={-1} ref={output} aria-live="polite" className="case-answer">
        {dirty ? <section className="workspace"><h2>Ready to check</h2>Recalculate to check these edits, or undo them to start from a sentence.</section>
          : result ? <Outcome result={result} change={change}/>
          : error ? <Interrupted error={error} retry={retry}/>
          : <p role="status">Checking this case…</p>}
      </div>
    </div>
  </>;
}
