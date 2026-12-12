import { useState } from "react";
import { useDraft, useEditedExamples } from "./Drafts.tsx";
import { Artwork } from "./Artwork.tsx";
import { Dialog, Icon, Mark } from "./Controls.tsx";
import { examples, ids, type Scenario } from "./examples.ts";
import { PolicyText } from "./PolicyText.tsx";
import { excerptQuestion, type Excerpt } from "./document.ts";
import { MembershipReview } from "./Membership.tsx";
import { Graduation } from "./Graduation.tsx";
import { CaseReview } from "./CaseReview.tsx";

export function Gallery({ choose, editedRule }: { choose: (id: Scenario) => void; editedRule:boolean }) {
  const edited=useEditedExamples();
  const draft=(id:Scenario)=>edited(id) || (id==="membership" && editedRule);
  return <>
    <header className="gallery-header">
      <h1>Explore examples</h1>
      <p className="lead">{ids.some(draft) ? "Drafts stay in this tab until you reset the example or refresh the page."
        : "Choose a question, change a rule and see the result. Each example starts with local data."}</p>
    </header>
    <div className="gallery">
      {ids.map(id => <button key={id} onClick={() => choose(id)}>
        <Artwork id={id} />
        <span className="eyebrow">{examples[id].source}{draft(id) && <span className="draft-flag">Draft</span>}</span>
        <strong>{examples[id].name}<Icon name="arrow" /></strong>
        <span>{examples[id].detail}</span>
      </button>)}
    </div>
  </>;
}

export function ScenarioView({ id, draft, edit, reset, excerpt }: {
  id: Scenario; draft: string; excerpt?:Excerpt; edit: (s: string, source?:Excerpt) => void; reset: () => void
}) {
  const current = examples[id];
  const [show, setShow] = useState<"why" | "guide" | "document">();
  const [review, setReview] = useState(false);
  const [mapping, save] = useDraft("membership","purchases");
  const tooLong=draft.length>1200;
  if (id === "graduation") return <Graduation/>;
  if (id !== "membership") return <CaseReview id={id}/>;
  const custom=!!excerpt || draft!==current.rule;
  if (review) return <MembershipReview draft={draft} excerpt={excerpt} saved={mapping} remember={save} back={updated => {
    if (updated) {
      if (excerpt && updated.focus !== excerpt.focus) edit(draft,{lines:excerpt.lines,focus:updated.focus});
    }
    setReview(false);
    requestAnimationFrame(() => document.getElementById("proposed")?.focus());
  }} />;
  return <>
    <div className="topic">
      <span className="eyebrow"><span className="number">0{ids.indexOf(id) + 1}</span>{current.name}</span>
      <span>{current.source} · Local example</span>
    </div>
    <section className="intro">
      <div>
        <h1>{custom ? excerptQuestion(excerpt ? mapping?.focus ?? excerpt.focus : undefined) : current.title}</h1>
        <p className="lead">{custom ? "Check a plan against a separate lifetime purchase. Confirm which benefits each one unlocks, then replay the expiry." : current.intro}</p>
        <button className="hint" aria-haspopup="dialog" onClick={() => setShow("why")}><Mark size={18} />Why this matters</button>
      </div>
      <Artwork id={id} custom={custom} />
    </section>
    <section className="workspace">
      <div className="strip input-tools">
        <label htmlFor="proposed">Proposed rule</label>
        <button className="guide" aria-haspopup="dialog" onClick={()=>setShow("guide")}>What can I enter?</button>
        <button className="from-document" aria-haspopup="dialog" onClick={()=>setShow("document")}>Use a document</button>
        <button onClick={()=>{save(undefined);reset();}}><Icon name="reset" size={16}/>Reset</button>
      </div>
      {excerpt && <p className="selected-rule">{excerpt.lines} · Selected text only</p>}
      <textarea id="proposed" rows={excerpt?6:3} spellCheck={false} autoComplete="off" aria-invalid={tooLong} value={draft} onChange={e => edit(e.target.value)}
        aria-describedby="input-help" placeholder="When Pro expires, remove all Pro benefits."/>
      <div className="details"><span id="input-help" role={tooLong?"alert":undefined}>
        {tooLong ? "This rule exceeds 1,200 characters. Shorten it without dropping any conditions."
          : excerpt ? "Confirm that this includes every relevant condition. Editing removes the source reference."
          : "Try the sample or enter one expiry rule. Next, confirm what each purchase unlocks."}</span>
        <button className="primary" disabled={tooLong || !draft.trim()} onClick={() => setReview(true)}>Review rule<Icon name="arrow"/></button>
      </div>
    </section>
    {show === "document" && <PolicyText close={()=>setShow(undefined)} use={(text,source)=>{
      setShow(undefined);
      save(undefined);
      edit(text,source);
      requestAnimationFrame(()=>{
        const area=document.querySelector<HTMLTextAreaElement>("#proposed");
        area?.focus();
        area?.setSelectionRange(0,0);
        area?.scrollTo(0,0);
      });
    }}/>}
    {show === "guide" && <Dialog title="What can I enter?" close={()=>setShow(undefined)}>
      <p>This example asks one question. <strong>Which benefits should a customer keep when a membership expires?</strong></p>
      <p>Enter the relevant clause. Name the plan, when it ends and what to remove. Put quotation marks around a longer name like “Gold Plus” each time you use it.</p>
      <div className="quote"><Mark size={18}/>When Gold expires, remove all Gold benefits. Keep lifetime access.</div>
      <p>You can include both lists in the rule, using commas between benefit names.</p>
      <div className="quote"><Mark size={18}/>Lifetime grants: Course. Gold grants: Course, Chat.</div>
      <p>You can add one question on its own line, such as “Will Course stay when Gold expires?” Or choose a benefit during review.</p>
      <p>Next, confirm which benefits the purchases grant. If the rule breaks the promise, try a fix on the same purchases.</p>
      <p className="caption">This field checks a short rule locally. You don’t need a full document or a separate question. To work from a longer policy, choose Use a document. Leave out customer details.</p>
    </Dialog>}
    {show === "why" && <Dialog title="Why this matters" close={() => setShow(undefined)}>
      <p>{custom ? "An expiry rule can accidentally remove access from a separate purchase. Check which purchase still grants each benefit before ending access. Here is the original local example." : current.note}</p><div className="quote"><Mark size={18}/><span>{current.rule}</span></div>
      <p className="caption">Source · {current.source} example, synthetic data</p>
    </Dialog>}
  </>;
}
