import { useEffect, useState } from "react";
import type { RuleFields } from "./template.ts";
import { Dialog, Icon, Mark } from "./Controls.tsx";
import "./guide.css";

const sample:RuleFields={
  plan:"Gold",lifetime:"Workshop",recurring:"Workshop, Office hours",
  expiry:"associated",focus:""
};

type GuideProps={
  use:(text:string)=>void; close:()=>void; replacing:boolean;
  question?:{text:string;target:string;benefit:string};
};

function useTemplates() {
  const [templates,load]=useState<typeof import("./template.ts")>();
  const [failed,fail]=useState(false);
  useEffect(()=>{
    let active=true;
    import("./template.ts").then(module=>{
      if(active) load(module);
    }).catch(()=>{if(active)fail(true)});
    return ()=>{active=false};
  },[]);
  return {templates,failed};
}

export function MissingList({draft,purchase,message,apply,revise}:{
  draft:string; purchase:string; message:string;
  apply:(text:string,line:string)=>void; revise:()=>void;
}){
  const [value,edit]=useState("");
  const {templates,failed}=useTemplates();
  const result=value.trim() ? templates?.addBenefits(draft,purchase,value) : undefined;
  return <form className="issues question-start add-list" onSubmit={event=>{
    event.preventDefault();
    if(result?.text) apply(result.text,result.line);
  }}>
    <div role="alert"><h2>One list is missing</h2><p>{message}</p></div>
    <label>{purchase} benefits<input value={value} autoComplete="off" spellCheck={false}
      aria-describedby={result?.issue ? "list-issue" : "list-help"} aria-invalid={!!result?.issue}
      onChange={event=>edit(event.target.value)}/></label>
    <small id="list-help">Separate names with commas.</small>
    {result?.issue && <p role="alert" id="list-issue">{result.issue}</p>}
    {result?.line && <p data-added-preview>{result.line}</p>}
    {failed && <p role="alert">Choose Revise proposal to type the list directly.</p>}
    <div className="actions">
      <button className="primary" disabled={!result?.text}>Add to draft<Icon name="arrow"/></button>
      <button type="button" className="secondary" onClick={revise}>Revise proposal</button>
    </div>
  </form>;
}

export function RuleGuide({use,close,replacing,question}:GuideProps) {
  const [fields,edit]=useState<RuleFields>(question
    ? {plan:question.target,focus:question.benefit,lifetime:"",recurring:"",expiry:""} : sample);
  const {templates,failed}=useTemplates();
  const ready=!question || (fields.expiry && fields.lifetime.trim() && fields.recurring.trim());
  const result=ready ? templates?.composeRule(fields,question?.text) : undefined;
  const {text,choices=[],issue,invalid=[]}=result??{};
  function field(key:"plan"|"lifetime"|"recurring",title:string) {
    return <label>{title}<input value={fields[key]} autoComplete="off" spellCheck={false}
      aria-invalid={invalid.includes(key)} aria-describedby={invalid.includes(key)?"template-issue":undefined}
      onChange={e=>edit({...fields,[key]:e.target.value})}/></label>;
  }

  return <Dialog title={question?"Add missing details":"What can I enter?"} close={close}>
    <div className="rule-guide" data-completing={question?true:undefined}>
      {!question && <p><strong>Which benefits stay when the plan expires?</strong> Enter one rule to find out. A full document and a separate question are optional.</p>}
      <div className="builder">
        <div className="builder-fields">
          <h3>{question ? question.target : "Build a rule"}</h3>
          {!question && field("plan","Plan name")}
          <label>At expiry<select value={fields.expiry}
            onChange={e=>edit({...fields,expiry:e.target.value as RuleFields["expiry"]})}>
            {question && <option value="">Choose an action</option>}
            <option value="associated">Remove all plan benefits</option>
            <option value="membership-only-v1">Remove only plan grants</option>
          </select></label>
          {field("lifetime","Lifetime benefits")}
          {field("recurring","Plan benefits")}
          <small>Separate names with commas. Spell shared benefits the same way in both purchases.</small>
          {!question && <label>Question about (optional)<select value={fields.focus} aria-invalid={invalid.includes("focus")}
            aria-describedby={invalid.includes("focus")?"template-issue":undefined}
            onChange={e=>edit({...fields,focus:e.target.value})}>
            <option value="">All benefits</option>
            {!!fields.focus && !choices.includes(fields.focus) && <option value={fields.focus} disabled>{fields.focus} · Missing</option>}
            {choices.map(name=><option key={name}>{name}</option>)}
          </select></label>}
        </div>
        <div className="builder-example">
          <h3><Mark size={17}/>{question && !text ? "Your question" : "Your draft"}</h3>
          {question && !text && <p data-question>{question.text}</p>}
          {text && <p data-template>{text}</p>}
          {issue && <p id="template-issue" role="alert">{issue}</p>}
          {!templates && <p role="status">{failed
            ? "The form couldn’t load. Close it and type your rule in the editor."
            : "Preparing the form…"}</p>}
          {question ? <p className="caption">Include any exceptions before review. Leave out customer details.</p>
            : <p className="caption">Put quotes around longer names like “Gold Plus” when typing. You can add lists and choose a benefit during review. Leave out customer details.</p>}
          {replacing && !question && <p className="caption">This replaces your current draft. You can undo the change before editing.</p>}
          <button className="primary" disabled={!text} onClick={()=>{if(text)use(text)}}>
            {question?"Add to draft":replacing?"Replace draft":"Use this rule"}<Icon name="arrow"/>
          </button>
        </div>
      </div>
    </div>
  </Dialog>;
}
