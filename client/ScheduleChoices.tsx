import {useEffect, useLayoutEffect, useRef, useState} from "react";
import type {DegreePlan,DegreeResult} from "../server/graduation.ts";
import type {Alternative} from "./alternatives.ts";
import {Dialog,Icon} from "./Controls.tsx";

export function ScheduleChoices({plan, original, close, apply}:{
  plan:DegreePlan; original:DegreeResult; close:()=>void; apply:(next:DegreePlan)=>void;
}){
  const list=useRef<HTMLDivElement>(null);
  const [rows,setRows]=useState<Alternative[]>();
  const [index,choose]=useState(0);
  useEffect(()=>{
    let active=true;
    import("./localAnswer.ts").then(checker=>{
      if(!active)return;
      const options=checker.alternatives(plan);
      const meets=options.findIndex(r=>r.result.verdict==="Possible");
      choose(Math.max(meets,0));
      setRows(options);
    }).catch(()=>{if(active)setRows([])});
    return ()=>{active=false};
  },[plan]);
  useLayoutEffect(()=>{
    const panel=list.current;
    const row=panel?.querySelector("input:checked")?.closest("label");
    if(!panel || !row)return;
    const y=row.offsetTop;
    if(y<panel.scrollTop || y+row.offsetHeight>panel.scrollTop+panel.clientHeight)
      panel.scrollTop=y-Math.max(0,(panel.clientHeight-row.offsetHeight)/2);
  },[rows,index]);
  const term=(i:number|null)=>{
    if(i===null)return "No schedule in range";
    if(i<0)return "Already complete";
    const t=plan.facts.terms[i];
    return t.season+" "+t.year;
  };
  const selected=rows?.[index];
  const meets=rows?.some(c=>c.result.verdict==="Possible");
  const canRaise=rows?.some(c=>"capacity" in c.change);

  return <Dialog title="Compare schedules" close={close}>
    <div className="plan-options">
      <p>Target <strong>{term(plan.rules.target)}</strong> · Current finish <strong>{term(original.earliest)}</strong></p>
      {!rows ? <p role="status">Checking each change…</p> : !selected ?
        <p role="alert">Couldn’t compare this plan. Your entries are unchanged.</p> : <>
        <fieldset>
          <legend>Try one change at a time</legend>
          <div className="plan-options-list" ref={list}>
            {rows.map((option,i)=><label key={i}>
              <input type="radio" name="alternative" checked={index===i} onChange={()=>choose(i)}/>
              <span>{option.label}</span>
              <strong>{term(option.result.earliest)}</strong>
            </label>)}
          </div>
        </fieldset>
        {!canRaise && <small>The current limit already fits every unfinished course. Raising it won’t move a prerequisite.</small>}
        {!meets && <p>None of these single changes meets the target.</p>}
        <div className="option-result" data-option-answer={selected.result.verdict} role="status">
          <span>{selected.label}</span>
          <strong>{selected.result.verdict==="Possible"?"Meets target":"Misses target"} · {term(selected.result.earliest)}</strong>
          <p>{selected.result.explanation}</p>
        </div>
        <div className="choose-plan">
          <small>This changes the local example only. {"credit" in selected.change
            ? "Check your record before assuming prior credit." : "Check that the higher course load is allowed."} You can undo it.</small>
          <button className="primary" onClick={()=>apply(selected.plan)}>Try in plan<Icon name="arrow" /></button>
        </div>
      </>}
    </div>
  </Dialog>;
}
