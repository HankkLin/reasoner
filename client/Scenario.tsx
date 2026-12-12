import type { PracticeCase } from "./practice.ts";
import { useEffect, useRef, useState } from "react";
import { useDraft, useEditedExamples } from "./Drafts.tsx";
import { Artwork } from "./Artwork.tsx";
import { Dialog, DialogTrigger, Icon, Mark } from "./Controls.tsx";
import { examples, ids, type Scenario } from "./examples.ts";
import { PolicyText } from "./PolicyText.tsx";
import { excerptQuestion, sourceNote, type Excerpt } from "./document.ts";
import { RuleGuide } from "./RuleGuide.tsx";
import { MembershipReview, type MappingDraft } from "./Membership.tsx";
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

export function ScenarioView({ id, draft, edit, reset, excerpt, practice }: {
  id: Scenario; practice?:PracticeCase; draft: string; excerpt?:Excerpt; edit: (s: string, source?:Excerpt) => void; reset: () => void
}) {
  const current = examples[id];
  const [show, setShow] = useState<"why" | "guide" | "document">();
  const [review, setReview] = useState(false);
  const [mapping, save] = useDraft("membership","purchases");
  const [previous,backup]=useState<{text:string;source?:Excerpt;mapping?:MappingDraft}>();
  const field=useRef<HTMLTextAreaElement>(null);
  const focusAfterEdit=useRef<"start"|"return"|undefined>(undefined);
  // Run after dialog cleanup in this commit. A later animation frame can
  // land between the reader's Select All and Paste and collapse the selection.
  useEffect(()=>{
    const mode=focusAfterEdit.current;
    focusAfterEdit.current=undefined;
    const area=field.current;
    if(!mode || !area || document.activeElement===area) return;
    area.focus({preventScroll:mode==="start"});
    if(mode==="start"){
      area.setSelectionRange(0,0);
      area.scrollTo(0,0);
      area.closest(".workspace")?.scrollIntoView({block:"nearest"});
    }
  });
  const tooLong=draft.length>1200;
  if (id === "graduation") return <Graduation practice={practice}/>;
  if (id !== "membership") return <CaseReview id={id} practice={practice}/>;
  const custom=!!excerpt || draft!==current.rule;
  const replacing=!!(excerpt || mapping || (custom && draft.trim()));

  function place(text:string,source?:Excerpt,values?:MappingDraft) {
    setShow(undefined);
    save(values);
    focusAfterEdit.current="start";
    edit(text,source);
  }
  function replaceDraft(text:string,source?:Excerpt) {
    backup(replacing ? {text:draft,source:excerpt,mapping} : undefined);
    place(text,source);
  }

  if (review) return <MembershipReview draft={draft} excerpt={excerpt} saved={mapping} remember={save}
    complete={(text,source)=>{setReview(false);replaceDraft(text,source)}} back={updated => {
    if (updated) {
      if (excerpt && updated.focus !== excerpt.focus) edit(draft,{...excerpt,focus:updated.focus});
    }
    focusAfterEdit.current="return";
    setReview(false);
  }} />;
  return <>
    <div className="topic">
      <span className="eyebrow"><span className="number">0{ids.indexOf(id) + 1}</span>{current.name}</span>
      <span>{current.source} · {practice ? <strong data-practice>Practice {practice.number}</strong> : "Local example"}</span>
    </div>
    <section className="intro">
      <div>
        <h1>{custom ? excerptQuestion(excerpt ? mapping?.focus ?? excerpt.focus : undefined) : current.title}</h1>
        <p className="lead">{custom ? "Check a plan against a separate lifetime purchase. Confirm which benefits each one unlocks, then replay the expiry." : current.intro}</p>
        <DialogTrigger className="hint" onClick={() => setShow("why")}><Mark size={18} />Why this matters</DialogTrigger>
      </div>
      <Artwork id={id} custom={custom} />
    </section>
    <section className="workspace">
      <div className="strip input-tools">
        <label htmlFor="proposed">Proposed rule</label>
        <DialogTrigger className="guide" onClick={()=>setShow("guide")}>What can I enter?</DialogTrigger>
        <DialogTrigger className="from-document" onClick={()=>setShow("document")}>Use a document</DialogTrigger>
        <button onClick={()=>{backup(undefined);save(undefined);reset();}}><Icon name="reset" size={16}/>Reset</button>
      </div>
      {excerpt && <p className="selected-rule">{sourceNote(excerpt)}</p>}
      <textarea id="proposed" ref={field} rows={excerpt?6:Math.max(3,draft.split("\n",6).length)}
        data-expanded={draft.includes("\n") || draft.length>160 || undefined} spellCheck={false} autoComplete="off" aria-invalid={tooLong} value={draft} onChange={e=>{backup(undefined);edit(e.target.value)}}
        aria-describedby="input-help" placeholder="When Pro expires, remove all Pro benefits."/>
      <div className="details"><span><span id="input-help" role={tooLong?"alert":undefined}>
        {tooLong ? "This rule exceeds 1,200 characters. Shorten it without dropping any conditions."
          : excerpt ? "Confirm that this includes every relevant condition. Editing removes the source reference."
          : "Start with one expiry rule or a question about a plan. Confirm what each purchase unlocks."}</span>
        {previous && <> <button className="restore" onClick={()=>{
          backup(undefined);
          place(previous.text,previous.source,previous.mapping);
        }}>Undo replacement</button></>}
      </span>
        <button className="primary" disabled={tooLong || !draft.trim()} onClick={() => setReview(true)}>Review rule<Icon name="arrow"/></button>
      </div>
    </section>
    {show === "document" && <PolicyText draft={excerpt ? undefined : draft} close={()=>setShow(undefined)} use={replaceDraft}/>}
    {show === "guide" && <RuleGuide close={()=>setShow(undefined)} use={replaceDraft} replacing={replacing}/>}
    {show === "why" && <Dialog title="Why this matters" close={() => setShow(undefined)}>
      <p>{custom ? "An expiry rule can accidentally remove access from a separate purchase. Check which purchase still grants each benefit before ending access. Here is the original local example." : current.note}</p><div className="quote"><Mark size={18}/><span>{current.rule}</span></div>
      <p className="caption">Source · {current.source} example, synthetic data</p>
    </Dialog>}
  </>;
}
