import { useLayoutEffect, useRef, useState } from "react";
import { benefitLabel, validBenefit } from "../server/shared/benefits.ts";
import { Dialog, Icon, Mark } from "./Controls.tsx";
import { paragraphs, startsCondition, readPolicy, lineRange, excerptQuestion, type Paragraph, type Excerpt } from "./document.ts";
import "./document.css";

const sample=[
  "Membership handbook",
  "Lifetime grants: Workshop.\nGold grants: Workshop, Chat.",
  "When Gold expires, remove all Gold benefits.\nKeep lifetime access.",
  "Support hours are listed in the help center."
].join("\n\n");

export function PolicyText({close,use}:{
  close:()=>void;
  use:(text:string,source:Excerpt)=>void;
}){
  const [text,setText]=useState("");
  const [parts,setParts]=useState<Paragraph[]>([]);
  const [selected,setSelected]=useState<number[]>([]);
  const [accepted,setAccepted]=useState(false);
  const [focus,setFocus]=useState("");
  const [error,setError]=useState("");
  const [reading,setReading]=useState(false);
  const file=useRef<HTMLInputElement>(null);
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

  function edit(value:string,replace=false){
    active.current?.abort();
    active.current=undefined;
    setPages(previous=>replace || !previous ? undefined : []);
    setFocus("");
    setAccepted(false);
    setReading(false);
    setText(value);
    setError("");
  }

  async function read(input:File) {
    edit("",true);
    setReading(true);
    const request=new AbortController();
    active.current=request;
    try {
      const value=await readPolicy(input,request.signal);
      if(active.current===request) {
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
    setSelected(indices);
  }

  function find() {
    try {
      const list=paragraphs(text);
      changed.current=true;
      setParts(list);
      select(list.length===1?[0]:[]);
      setError("");
    } catch(failure) { setError((failure as Error).message); }
  }

  const chosen=parts.filter((_,i)=>selected.includes(i));
  const proposal=chosen.map(p=>p.text).join("\n\n");
  const omitted=parts.length-chosen.length;
  const benefit=benefitLabel(focus.trim());
  const validFocus=!benefit || (!benefit.includes(",") && validBenefit(benefit));
  const continuation=parts.find((p,i)=>!selected.includes(i) && selected.includes(i-1) &&
    startsCondition(p.text));
  const permitted=proposal.length>0 && proposal.length<=1200 && validFocus && !continuation && ((!omitted && !pages) || accepted);
  const lines=(pages ? pages.length ? "PDF · " : "Edited PDF text · " : "")+(chosen.length===1&&chosen[0].start===chosen[0].end?"Line ":"Lines ")+chosen.map(lineRange).join(", ");

  return <Dialog title="Choose policy text" close={close}>
    <div className="document-picker">
      {!parts.length ? <>
        <h3 ref={step} tabIndex={-1}>Which benefits stay when a plan expires?</h3>
        <p>Paste your policy or open a file. You’ll select the paragraphs that describe one plan and its expiry rule.</p>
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
        <label>Policy text<textarea rows={6} value={text} autoComplete="off" spellCheck={false}
          placeholder="Separate paragraphs with a blank line." onChange={e=>edit(e.currentTarget.value)}/></label>
        {pages && <p className="pdf-note" role="status">{pages.length ?
          "PDF · "+pages.length+(pages.length===1 ? " page" : " pages") : "Edited PDF text"} · Check the wording against the original. Images, forms and notes may be missing.</p>}
        <p className="caption">The source stays on this device. Only the paragraphs you choose go to the local checker. Leave out personal details. Closing this window clears the source.</p>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={reading || !text.trim()} onClick={find}>{reading?"Reading…":"Choose paragraphs"}<Icon name="arrow"/></button>
      </> : <>
        <h3 ref={step} tabIndex={-1}>Select the rule and all conditions for one plan</h3>
        <div className="source-tools">
          <button className="secondary" onClick={()=>{changed.current=true;setParts([]);}}><Icon name="back"/>Edit text</button>
          <button onClick={()=>select(omitted?parts.map((_,i)=>i):[])}>{omitted?"Select all":"Clear selection"}</button>
          <small role="status">{chosen.length} of {parts.length} · {proposal.length.toLocaleString("en-US")} / 1,200 characters</small>
        </div>
        <div className="paragraphs" role="group" aria-label="Policy paragraphs">
          {parts.map((p,i)=><label key={i}>
            <input type="checkbox" checked={selected.includes(i)} onChange={e=>select(e.target.checked
              ? [...selected,i] : selected.filter(v=>v!==i))}/>
            <span><strong>{!!pages?.length && "Page "+pages.filter(row=>row<=p.start).length+" · "}{p.start===p.end?"Line ":"Lines "}{lineRange(p)}</strong>{p.text}</span>
          </label>)}
        </div>
        {proposal.length>1200 && <p role="alert">Select up to 1,200 characters. Keep all applicable exceptions.</p>}
        {continuation && <p role="alert">Include the condition that follows your selection on line {continuation.start}.</p>}
        {(!!omitted || !!pages) && !!chosen.length && <label className="ack">
          <input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>
          {pages ? "I’ve compared this text with the PDF and included every relevant condition. Only selected text will be checked."
            : "I’ve included all relevant conditions. Only selected text will be checked."}
        </label>}
        <label>Benefit to check<input value={focus} placeholder="Optional, e.g. Workshop" autoComplete="off" spellCheck={false}
          onChange={e=>setFocus(e.target.value)}/></label>
        {!validFocus?<p role="alert">Enter one benefit name up to 64 characters.</p>:
          <p className="check-question"><Mark size={18}/>{excerptQuestion(benefit)}</p>}
        <button className="primary" disabled={!permitted} onClick={()=>{
          if(permitted) use(proposal,{lines,...(benefit?{focus:benefit}:{})});
        }}>Use selected text<Icon name="arrow"/></button>
      </>}
    </div>
  </Dialog>;
}
