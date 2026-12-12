import { useEffect, useState } from "react";
import type { RuleFields, composeRule } from "./template.ts";
import { Dialog, Icon, Mark } from "./Controls.tsx";
import "./guide.css";

const sample:RuleFields={
  plan:"Gold",lifetime:"Workshop",recurring:"Workshop, Office hours",
  expiry:"associated",focus:""
};

export function RuleGuide({use,close,replacing}:{use:(text:string)=>void; close:()=>void; replacing:boolean}) {
  const [fields,edit]=useState(sample);
  const [compose,load]=useState<typeof composeRule>();
  const [failed,fail]=useState(false);
  useEffect(()=>{
    let active=true;
    import("./template.ts").then(module=>{
      if(active) load(()=>module.composeRule);
    }).catch(()=>{if(active)fail(true)});
    return ()=>{active=false};
  },[]);

  const result=compose?.(fields);
  const {text,choices=[],issue,invalid=[]}=result??{};
  function field(key:"plan"|"lifetime"|"recurring",title:string) {
    return <label>{title}<input value={fields[key]} autoComplete="off" spellCheck={false}
      aria-invalid={invalid.includes(key)} aria-describedby={invalid.includes(key)?"template-issue":undefined}
      onChange={e=>edit({...fields,[key]:e.target.value})}/></label>;
  }

  return <Dialog title="What can I enter?" close={close}>
    <div className="rule-guide">
      <p><strong>Which benefits stay when the plan expires?</strong> Enter one rule to find out. A full document and a separate question are optional.</p>
      <div className="builder">
        <div className="builder-fields">
          <h3>Build a rule</h3>
          {field("plan","Plan name")}
          <label>At expiry<select value={fields.expiry}
            onChange={e=>edit({...fields,expiry:e.target.value as RuleFields["expiry"]})}>
            <option value="associated">Remove all plan benefits</option>
            <option value="membership-only-v1">Remove only plan grants</option>
          </select></label>
          {field("lifetime","Lifetime benefits")}
          {field("recurring","Plan benefits")}
          <small>Separate names with commas. Spell shared benefits the same way in both purchases.</small>
          <label>Question about (optional)<select value={fields.focus} aria-invalid={invalid.includes("focus")}
            aria-describedby={invalid.includes("focus")?"template-issue":undefined}
            onChange={e=>edit({...fields,focus:e.target.value})}>
            <option value="">All benefits</option>
            {!!fields.focus && !choices.includes(fields.focus) && <option value={fields.focus} disabled>{fields.focus} · Missing</option>}
            {choices.map(name=><option key={name}>{name}</option>)}
          </select></label>
        </div>
        <div className="builder-example">
          <h3><Mark size={17}/>Your draft</h3>
          {text && <p data-template>{text}</p>}
          {issue && <p id="template-issue" role="alert">{issue}</p>}
          {!compose && <p role="status">{failed
            ? "The builder couldn’t load. You can still enter a rule directly. Try “When Gold expires, remove all Gold benefits.”"
            : "Preparing the example…"}</p>}
          <p className="caption">Put quotes around longer names like “Gold Plus” when typing. You can add lists and choose a benefit during review. Leave out customer details.</p>
          {replacing && <p className="caption">This replaces your current draft. You can undo the change before editing.</p>}
          <button className="primary" disabled={!text} onClick={()=>{if(text)use(text)}}>
            {replacing?"Replace draft":"Use this rule"}<Icon name="arrow"/>
          </button>
        </div>
      </div>
    </div>
  </Dialog>;
}
