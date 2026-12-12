import type { PracticeCase } from "./practice.ts";
import { useEffect, useId, useRef, useState } from "react";
import type { Interpretation } from "../server/language.ts";
import { examples } from "./examples.ts";
import { Dialog, DialogTrigger } from "./Controls.tsx";
import { post } from "./api.ts";
import { guidance, reviewValues, wording, type Input } from "./sentences.ts";
import "./sentence.css";

type Preview=Exclude<ReturnType<typeof reviewValues>,string>;

function ReadValues({plan,practice,close,apply}:{plan:Input;practice?:PracticeCase;close:()=>void;apply:(input:Input)=>void}) {
  const [text,write]=useState(()=>practice?.text ?? wording(plan));
  const [reading,setReading]=useState(false);
  const [preview,show]=useState<Preview>();
  const [issue,warn]=useState("");
  const active=useRef(0);
  const field=useRef<HTMLTextAreaElement>(null);
  const useButton=useRef<HTMLButtonElement>(null);
  const note=useRef<HTMLParagraphElement>(null);
  const help=useId();
  const tooLong=text.length>1200;
  const problem=tooLong ? "Use up to 1,200 characters. Keep every relevant condition." : issue;

  useEffect(()=>{
    field.current?.focus();
    return ()=>{active.current++};
  },[]);
  useEffect(()=>{
    if (preview?.changed) useButton.current?.focus();
    else if (preview || issue) note.current?.focus();
  },[preview,issue]);

  function edit(value:string) {
    active.current++;
    write(value);
    setReading(false);
    show(undefined);
    warn("");
  }
  async function read() {
    const sequence=++active.current;
    warn("");
    setReading(true);
    try {
      const [parsed,checker]=await Promise.all([
        post<Interpretation>("parse",{domain:plan.domain,text}),import("./localAnswer.ts")
      ]);
      if (sequence!==active.current) return;
      if(!checker.matchesReading(plan.domain,text,parsed)) {
        warn("These values didn’t match your wording. Review it again.");
        return;
      }
      const result=reviewValues(plan,parsed);
      if (typeof result==="string") warn(result);
      else show(result);
    } catch {
      if(sequence===active.current) warn("The local reader is unavailable. Your wording is still here. Try again.");
    } finally {
      if (sequence===active.current) setReading(false);
    }
  }
  return <Dialog title="Use a sentence" close={close}>
    <div className="sentence">
      <p id={help}>{practice
        ? <strong data-practice>Practice {practice.number} · {examples[plan.domain].name}</strong>
        : "Edit the example below."} {guidance[plan.domain]}</p>
      <label>Your wording<textarea ref={field} rows={3} value={text} aria-describedby={help} aria-invalid={tooLong}
        spellCheck={false} autoComplete="off" onChange={e=>edit(e.target.value)}/></label>
      {problem && <p ref={note} tabIndex={-1} role="alert">{problem}</p>}
      {preview ? <>
        <p ref={note} tabIndex={-1}>{preview.changed ? "Check these changes before recalculating." : "These match your current values."}</p>
        <dl>{preview.rows.map(({label,value,before})=><div key={label}>
          <dt>{label}</dt>
          <dd>{before!==value ? <><span>From {before}</span> <strong>to {value}</strong></> : value}</dd>
        </div>)}</dl>
      </> : !problem && <p className="caption" role="status">{reading ? "Reading this example…" :
        practice ? "Review before applying. Cancel opens the original example." :
        "The local checker reads this format only. Nothing changes until you confirm."}</p>}
      <div className="actions">
        {preview
          ? <button ref={useButton} className="primary" disabled={!preview.changed} onClick={()=>apply(preview.next)}>Use these values</button>
          : <button className="primary" disabled={reading || tooLong || !text.trim()} onClick={read}>Review values</button>}
        <button onClick={close}>Cancel</button>
      </div>
    </div>
  </Dialog>;
}

export function Sentence({plan,disabled,practice,apply}:{
  plan:Input;disabled?:boolean;practice?:PracticeCase & {finish:()=>void};apply:(next:Input)=>void
}) {
  const [open,toggle]=useState(false);
  const opener=useRef<HTMLButtonElement>(null);
  function dismiss() {
    toggle(false);
    practice?.finish();
    // The first dialog opened from a link has no previous button to return to.
    if(practice) requestAnimationFrame(()=>opener.current?.focus());
  }
  return <>
    <DialogTrigger ref={opener} className="sentence-button" disabled={disabled} onClick={()=>toggle(true)}>Use a sentence</DialogTrigger>
    {(open || practice) && <ReadValues plan={plan} practice={practice} close={dismiss} apply={next=>{
      toggle(false);
      practice?.finish();
      apply(next);
    }}/>}
  </>;
}
