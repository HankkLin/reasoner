import type { Interpretation } from "../server/language.ts";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ReviewTransfer } from "./ReviewTransfer.ts";
import { benefitLabel, validBenefit } from "../server/shared/benefits.ts";
import { Dialog, Icon, Mark } from "./Controls.tsx";
import { paragraphs, startsCondition, readPolicy, lineRange, excerptQuestion, type Paragraph, type Excerpt } from "./document.ts";
import { Passages } from "./Passages.tsx";
import "./document.css";

const sample=[
  "Membership handbook",
  "Lifetime grants: Workshop.\nGold grants: Workshop, Chat.",
  "When Gold expires, remove all Gold benefits.\nKeep lifetime access.",
  "Support hours are listed in the help center."
].join("\n\n");

export function PolicyText({draft="",close,use}:{
  draft?:string;
  close:()=>void;
  use:(text:string,source:Excerpt)=>void;
}){
  const [question,setQuestion]=useState<Interpretation["needsRule"] | "loading" | "error">(
    draft.trimEnd().endsWith("?") ? "loading" : undefined
  );
  const [keep,setKeep]=useState(true);
  useEffect(()=>{
    if(question!=="loading") return;
    let live=true;
    import("./localAnswer.ts").then(({standaloneQuestion})=>{
      if(live) setQuestion(standaloneQuestion(draft));
    }).catch(()=>{if(live) setQuestion("error")});
    return ()=>{live=false};
  },[draft,question]);

  const [text,setText]=useState("");
  const [parts,setParts]=useState<Paragraph[]>([]);
  // Undefined means this source has not been reviewed. An empty array
  // means the reader deliberately left all paragraphs unselected.
  const [choices,setChoices]=useState<number[]>();
  const selected=choices ?? [];
  const [accepted,setAccepted]=useState(false);
  const [focus,setFocus]=useState("");
  const [error,setError]=useState("");
  const [reading,setReading]=useState(false);
  const file=useRef<HTMLInputElement>(null);
  const transfer=useContext(ReviewTransfer);
  const pdf=useRef<File|undefined>(undefined);
  const editor=useRef<HTMLTextAreaElement>(null);
  const restored=useRef(false);
  const notice=useRef<HTMLDivElement>(null);
  const [recovery,setRecovery]=useState<{text:string;pages?:number[];focus:string}>();
  // Undefined is plain text. An empty list means the PDF text was
  // edited, so its original page numbers are no longer reliable.
  const [pages,setPages]=useState<number[]>();
  const active=useRef<AbortController | undefined>(undefined);
  useLayoutEffect(()=>()=>{active.current?.abort()},[]);
  const step=useRef<HTMLHeadingElement>(null);
  const changed=useRef(false);

  useLayoutEffect(()=>{
    if(!changed.current) return;
    changed.current=false;
    step.current?.closest("dialog")?.scrollTo(0,0);
    step.current?.focus({preventScroll:true});
  },[parts]);

  useLayoutEffect(()=>{
    if(error) notice.current?.scrollIntoView({block:"nearest"});
  },[error]);

  function edit(value:string,replace=false){
    pdf.current=undefined;
    active.current?.abort();
    active.current=undefined;
    setRecovery(undefined);
    setChoices(undefined);
    setPages(previous=>replace || !previous ? undefined : []);
    setFocus("");
    setAccepted(false);
    setReading(false);
    setText(value);
    setError("");
  }

  function restore(){
    if(!recovery) return;
    restored.current=true;
    edit(recovery.text,true);
    setPages(recovery.pages);
    setFocus(recovery.focus);
  }
  useLayoutEffect(()=>{
    if(!restored.current) return;
    restored.current=false;
    const field=editor.current;
    if(!field) return;
    field.focus({preventScroll:true});
    field.setSelectionRange(0,0);
    field.scrollTo(0,0);
    field.closest("label")?.scrollIntoView({block:"nearest"});
  },[text]);

  async function read(input:File) {
    // Keep at most one source in this dialog, even across failed retries.
    // The reader must explicitly restore it and choose paragraphs again.
    const prior=text.trim() ? {text,pages,focus} : recovery;
    edit("",true);
    if(transfer && /\.pdf$/i.test(input.name) && input.size<=12*1024*1024)pdf.current=input;
    setRecovery(prior);
    setReading(true);
    const request=new AbortController();
    active.current=request;
    try {
      const value=await readPolicy(input,request.signal);
      if(active.current===request) {
        setRecovery(undefined);
        setText(value.text);
        setPages(value.starts);
      }
    } catch(failure) {
      if(active.current===request) setError((failure as Error).message);
    } finally {
      if(active.current===request) setReading(false);
    }
  }

  function select(indices:number[]) {
    setAccepted(false);
    setChoices(indices);
  }

  function find() {
    try {
      const list=paragraphs(text);
      changed.current=true;
      setParts(list);
      select(choices ?? (list.length===1?[0]:[]));
      setError("");
    } catch(failure) { setError((failure as Error).message); }
  }

  const chosen=parts.filter((_,i)=>selected.includes(i));
  const attach=typeof question==="object" && keep;
  const general=transfer && !reading && <div className="other-document">
    <span>{pdf.current?"Check the page order and ask about any policy.":"Working with a different kind of policy?"}
      {transfer.visited&&" This replaces the previous document analysis."}</span>
    <button onClick={()=>{
      transfer.open({file:pdf.current,text:pdf.current?"":text,question:attach?draft.trim():""});
      close();
    }}>{pdf.current?"Review this PDF in document analysis":text.trim()?"Review this text in document analysis":"Open document analysis"}<Icon name="arrow"/></button>
  </div>;
  const include=typeof question==="object" && <label className="keep-question">
    <input type="checkbox" checked={keep} onChange={e=>{
      setAccepted(false);
      setKeep(e.target.checked);
    }}/>
    <span><strong>Keep my question</strong>{draft.trim()}</span>
  </label>;
  const excerpt=chosen.map(p=>p.text).join("\n\n");
  const proposal=attach && excerpt ? draft.trim()+"\n"+excerpt : excerpt;
  const omitted=parts.length-chosen.length;
  const benefit=attach ? question.benefit : benefitLabel(focus.trim());
  const validFocus=!benefit || (!benefit.includes(",") && validBenefit(benefit));
  const continuation=parts.find((p,i)=>!selected.includes(i) && selected.includes(i-1) &&
    startsCondition(p.text));
  const permitted=proposal.length>0 && proposal.length<=1200 && validFocus && !continuation && ((!omitted && !pages) || accepted);
  const lines=(pages ? pages.length ? "PDF · " : "Edited PDF text · " : "")+(chosen.length===1&&chosen[0].start===chosen[0].end?"Line ":"Lines ")+chosen.map(lineRange).join(", ");

  return <Dialog title="Choose policy text" close={close}>
    <div className="document-picker">
      {!parts.length ? <>
        <h3 ref={step} tabIndex={-1}>{include ? "Paste a policy or open a file" : "Which benefits stay when a plan expires?"}</h3>
        {!include && <p>Paste your policy or open a file. You’ll select the paragraphs that describe one plan and its expiry rule.</p>}
        {include}
        <div className="source-tools">
          <button className="secondary" onClick={()=>file.current?.click()}>Open a file</button>
          <input hidden aria-label="Policy file" ref={file} type="file" accept=".txt,.md,.pdf" onChange={e=>{
            const input=e.currentTarget.files?.[0];
            e.currentTarget.value="";
            if(input) void read(input);
          }}/>
          <button className="guide" onClick={()=>edit(sample,true)}>Try sample</button>
          <small>UTF-8 .txt or .md · 64 KB<br/>Text PDF · 4 MB · 20 pages</small>
        </div>
        {error && <div ref={notice} className="import-error">
          <p role="alert">{error}{recovery && " You can restore the previous text while this window is open."}</p>
          {recovery && <button className="secondary" onClick={restore}>Restore previous text</button>}
          {general}
        </div>}
        {!error&&!include&&general}
        <label>Policy text<textarea ref={editor} rows={include ? 5 : 6} value={text} autoComplete="off" spellCheck={false}
          placeholder="Separate paragraphs with a blank line." onChange={e=>edit(e.currentTarget.value)}/></label>
        {pages && <p className="pdf-note" role="status">{pages.length ?
          "PDF · "+pages.length+(pages.length===1 ? " page" : " pages") : "Edited PDF text"} · Check the wording against the original. Images, forms and notes may be missing.</p>}
        <p className="caption">The source stays on this device. {attach ? "Only your question and selected paragraphs go to the local checker." : "Only the paragraphs you choose go to the local checker."} Leave out personal details. Closing this window clears the source.</p>
        {question==="error" && <p role="alert">The question couldn’t be read. Close this window and add the rule below your question in the editor.</p>}
        <button className="primary" disabled={reading || question==="loading" || question==="error" || !text.trim()} onClick={find}>
          {reading || question==="loading" ? "Reading…" : "Choose paragraphs"}<Icon name="arrow"/></button>
        {!error&&include&&general}
      </> : <>
        <h3 ref={step} tabIndex={-1}>Select the rule and all conditions for one plan</h3>
        <Passages parts={parts} selected={selected} pages={pages} select={select} length={proposal.length}
          edit={()=>{changed.current=true;setParts([])}}/>
        {proposal.length>1200 && <p role="alert">{attach
          ? "The question and selected text exceed 1,200 characters. Shorten the question or selection without dropping conditions."
          : "Select up to 1,200 characters. Keep all applicable exceptions."}</p>}
        {continuation && <p role="alert">{continuation.start===continuation.end
          ? "Include the condition that follows your selection on line "+continuation.start+"."
          : "Include the full condition on lines "+lineRange(continuation)+"."}</p>}
        {(!!omitted || !!pages) && !!chosen.length && <label className="ack">
          <input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>
          <span>{pages ? "I’ve compared this text with the PDF and included every relevant condition."
            : "I’ve included all relevant conditions."} {attach
              ? "Only my question and the selected text will be checked."
              : "Only selected text will be checked."}</span>
        </label>}
        {include}
        {!attach && <>
          <label>Benefit to check<input value={focus} placeholder="Optional, e.g. Workshop" autoComplete="off" spellCheck={false}
            onChange={e=>setFocus(e.target.value)}/></label>
          {!validFocus ? <p role="alert">Enter one benefit name up to 64 characters.</p> :
            <p className="check-question"><Mark size={18}/>{excerptQuestion(benefit)}</p>}
        </>}
        <button className="primary" disabled={!permitted} onClick={()=>{
          if(permitted) use(proposal,{lines,...(attach?{withQuestion:true}:{}),...(benefit?{focus:benefit}:{})});
        }}>Use selected text<Icon name="arrow"/></button>
      </>}
    </div>
  </Dialog>;
}
