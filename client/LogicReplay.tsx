import { useState, useRef, type ReactNode } from "react";
import type { PolicyModel, Clause } from "../server/shared/policy.ts";
import { statement, literalName, edge } from "../server/shared/policy.ts";
import { holds, allows, type Receipt, type Report } from "../server/shared/evidence.ts";
import { application, leanFile } from "../server/shared/leanFile.ts";
import { Icon, Mark } from "./Controls.tsx";
import {SourceLink} from "./ExploreDocument.tsx";
import {SourcePassages} from "./SourcePassages.tsx";
import type {Source} from "./policySource.ts";
import {certificate} from "../server/shared/certificate.ts";

import {verdicts,type DocumentAnswer} from "../server/shared/documentAnswer.ts";
export function Conditions({model,values}:{model:PolicyModel;values:number[]}) {
  return <div className="pa-conditions">{values.map(v=><span key={v} data-negative={v<0||undefined}>
    {statement(model,v)}
  </span>)}</div>;
}
export function ClauseText({r,model}:{r:Clause;model:PolicyModel}) {
  return <>{r.when.length>0 && <>If {r.when.map(n=>statement(model,n)).join(" and ")}, then </>}
    <strong>{statement(model,r.then)}</strong></>;
}
function facts(model:PolicyModel,w:number) {
  return model.facts.map((_,i)=>holds(w,i+1)?i+1:-(i+1));
}
function outcomeName(model:PolicyModel,w:number) {
  return model.outcomes.filter((_,i)=>holds(w,model.facts.length+i+1)).join(" + ")||"None of these outcomes";
}
function summary(m:PolicyModel,{answer:a}:Receipt) {
  switch(a.verdict){
    case "conflict":return "In this situation, every available choice breaks a rule.";
    case "yes":case "no":return statement(m,a.verdict==="yes"?m.ask:-m.ask)+". This holds in every compliant outcome under these assumptions.";
    case "conditional":return "The answer changes with the circumstances. Compare one case on each side.";
    case "undetermined":return "The same starting facts allow both answers. The rules don’t settle whether “"+literalName(m,m.ask)+"” is true.";
    case "impossible":return "The starting assumptions and the limits on possible choices cannot hold together. Review the scope.";
    case "clear":return "At least one choice satisfies the rules in every situation checked. This applies only to the scope below.";
  }
}

function Dependencies({model,steps,index,jump}:{model:PolicyModel;steps:number[];index:number;jump:(i:number)=>void}){
  const conditions=model.rules[steps[index]-1].when;
  if(!conditions.length)return null;
  return <div data-dependencies="">
    {conditions.map(n=>{
      const earlier=steps.slice(0,index).findIndex(id=>model.rules[id-1].then===n);
      return earlier<0?<div key={n}>Starting fact · {statement(model,n)}</div>:
        <button key={n} onClick={()=>jump(earlier)}>Step {earlier+1} · {statement(model,n)}</button>;
    })}
  </div>;
}

function Observations({model,answer:a,externalOnly}:{model:PolicyModel;answer:Report;externalOnly:boolean}){
  const options=[a.forYes,a.forNo].map(ns=>ns.filter(n=>!externalOnly||Math.abs(n)<=model.facts.length));
  if(!options.some(group=>group.length))return null;
  return <section className="pa-panel" data-observations="">
    <h2>What would settle this?</h2>
    <p>Lean found the following conditions. Each one, by itself, settles the question in all matching outcomes that follow the rules.</p>
    {options.map((conditions,i)=>conditions.length>0&&<div key={i}>
      <strong>{i===0?"Yes":"No"}, if any one of these is true</strong>
      <ul>{conditions.map(n=><li key={n}>{statement(model,n)}</li>)}</ul>
    </div>)}
  </section>;
}

type Frame={label:string; title:string; description:string; ids:number[];values?:number[]};
function frames(m:PolicyModel,{answer:a,input}:Receipt,document=false):Frame[] {
  if(a.verdict==="conflict")return a.examples.map(w=>{
    const ids=a.core.filter(i=>!allows(w,input.rules[i-1]));
    const r=m.rules[ids[0]-1];
    return {label:outcomeName(m,w),title:"Breaks "+ids.map(i=>"rule "+i).join(" and "),
      description:"This choice fails the requirement “"+statement(m,r.then)+"”.",ids};
  });
  if(a.verdict==="undetermined"||a.verdict==="conditional")return a.examples.map((w,i)=>{
    const values=[...m.facts,...m.outcomes].map((_,j)=>holds(w,j+1)?j+1:-(j+1));
    return {label:i===0?"Case A · Yes":"Case B · No",title:statement(m,i===0?m.ask:-m.ask),
      description:"All modeled rules hold in this example.",ids:[],values};
  });
  if(document&&a.verdict==="clear")return m.rules.flatMap((rule,i)=>rule.kind==="scope"?[]:[{
    label:statement(m,rule.then),title:"Rule "+(i+1),
    description:rule.when.length?"When the following conditions hold, the rule applies.":"The rule applies without a further condition.",
    values:rule.when,ids:[i+1]}]);
  if(a.verdict==="clear")return [{label:"A compliant choice",title:outcomeName(m,a.examples[0]),
    description:"One example from the checked situations.",values:facts(m,a.examples[0]),ids:[]}];
  const trace=a.steps.length>0;
  return (trace?a.steps:a.core).map(i=>{
    const r=m.rules[i-1];
    return {label:trace?statement(m,r.then):"Rule "+i,title:trace?statement(m,r.then):"Why this rule matters",
      description:trace?(r.when.length?"Follows from "+r.when.map(n=>"“"+statement(m,n)+"”").join(" and ")+".":"This rule applies unconditionally."):
      "Omitting this rule from the supporting set would admit a different outcome.",ids:[i]};
  });
}

function ProvenClaims({receipt,model}:{receipt:Receipt;model:PolicyModel}){
  if(!receipt.proof)return null;
  const proof=certificate(receipt);
  return <section className="pa-panel pa-proved" aria-label="What Lean proved">
    <div className="pa-between"><h2>What Lean proved</h2>
      <span className="eyebrow">{proof.statements.length} theorems checked</span></div>
    <p>Each statement follows from the listed conditions and rules. The proof covers this interpretation of the text.</p>
    {proof.additional.map(({values,rules},i)=><div className="pa-difference" key={"conflict"+i} data-other-conflict="">
      <strong>Another conflict · Rules {rules.join(", ")}</strong>
      {!!values.length&&<Conditions model={model} values={values}/>}
      <p>These rules cannot all be followed in this situation. Removing any one from this group makes the others compatible.</p>
      <ol>{rules.map(n=><li key={n}><ClauseText model={model} r={model.rules[n-1]}/></li>)}</ol>
    </div>)}
    {proof.triggers.map(({kind,values,conditional})=><div key={kind} data-combination={kind} className="pa-difference">
      <strong>{kind==="conflict"?"What forces the conflict":kind==="yes"?"When the answer is yes":"When the answer is no"}</strong>
      {values.length?<><p>{conditional?"Given your starting facts, ":"In the rules checked, "}
        {values.length===1?"this condition is enough.":"these conditions together are enough."}</p>
        <ol>{values.map(n=><li key={n}>{statement(model,n)}</li>)}</ol>
        <p>{kind==="conflict"?"Drop any one and the rules in this conflict can be followed together.":
          "Drop any one of these conditions and the opposite answer becomes possible."}</p></>:
        <p>The result follows without any additional starting condition.</p>}
    </div>)}
    {!!model.actions?.length&&<p className="pa-qualifier">In a compliant case, a required action happens and a performed action must be permitted. An allowed action can still be optional.</p>}
    {model.fields?.map((f,i)=><div className="pa-scale" key={"field"+i}>
      <strong>{f.label} · one value at a time</strong>
      <div>{f.options.map(v=><span key={v.id}>{v.value}</span>)}</div>
    </div>)}
    {proof.comparisons.map(({left,right,forward,backward})=>{
      const a=model.rules[left-1],b=model.rules[right-1];
      if(a.page===b.page&&a.quote===b.quote)return null;
      const stronger=forward?left:right,weaker=forward?right:left;
      const joint=receipt.proof?.names.includes("ifExclusive"+left+"And"+right);
      return <div className="pa-difference" key={left+"-"+right}>
        <strong>Rules {left} and {right} · {forward&&backward?"Equivalent here":forward||backward?"One is stricter":"Different requirements"}</strong>
        <p>{forward&&backward?"Each rule implies the other under the checked conditions.":
          forward||backward?"Meeting rule "+stronger+" also satisfies rule "+weaker+". The reverse can fail.":
          "The two rules can be followed together. In this reading, neither rule alone implies the other."}</p>
        <ol>{[a,b].map((r,i)=><li key={i}><ClauseText model={model} r={r}/></li>)}</ol>
        {joint&&<p data-joint-choice=""><strong>What if only one is possible?</strong> When these rules apply, both outcomes are required. If only one is possible, the rules conflict. This extra limit is hypothetical.</p>}
      </div>;
    })}
    {model.measures?.map((m,i)=><div className="pa-scale" key={i}>
      <strong>Measure {i+1} · {m.label}</strong>
      <div>{[0,...m.cuts.map(c=>c.minimum)].map((minimum,j)=>{
        const upper=m.cuts[j]?.minimum;
        const inRange=m.value!==null&&m.value>=minimum&&(!upper||m.value<upper);
        return <span key={minimum} className={inRange?"pa-selected":""}>{upper?upper===minimum+1?minimum:minimum+"–"+(upper-1):minimum+"+"}{inRange?" · your case":""}</span>;
      })}</div>
    </div>)}
    {proof.statements.map((s,i)=><details key={s.name} data-proof={s.name}>
      <summary>{i+1}. {s.name.startsWith("consequence")&&s.goal?statement(model,s.goal):s.title}</summary>
      {s.goal!==undefined&&<p><strong>{statement(model,s.goal)}</strong></p>}
      {s.values.length>0&&<><p>{s.values.length===model.facts.length+model.outcomes.length?
        "One concrete case that satisfies this statement":"Starting conditions for this statement"}</p>
        <Conditions values={s.values} model={model}/></>}
      {s.rules.length>0&&<div>{s.rules.map(id=><p key={id}><b>{model.rules[id-1].kind==="scope"?"Scope":"Rule"} {id} · Page {model.rules[id-1].page}</b>
        <br/><ClauseText r={model.rules[id-1]} model={model}/></p>)}</div>}
      <small>Lean theorem · <code>{s.name}</code></small>
    </details>)}
  </section>;
}
function Technical({receipt,model}:{receipt:Receipt;model:PolicyModel}) {
  const [full,setFull]=useState(false);
  function download(){
    const a=document.createElement("a");
    const url=URL.createObjectURL(new Blob([leanFile(receipt)],{type:"text/plain;charset=utf-8"}));
    a.href=url;
    a.download="Asterisk-"+receipt.modelId.slice(0,10)+".lean";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),5000);
  }
  return <details className="pa-technical pa-panel">
    <summary><Icon name="code"/>View Lean code <span>Advanced</span></summary>
    <p className="pa-warning"><strong>Technical details.</strong> This view uses formal logic and Lean syntax.
      You can follow the entire explanation in the replay without reading code.</p>
    <p>Lean 4.36.0 · Local checker <code>{receipt.source.slice(0,12)}</code> · Model <code>{receipt.modelId.slice(0,12)}</code></p>
    {receipt.proof&&<p>The theorem block for this document was checked by Lean. Proof fingerprint <code>{receipt.proof.sha256.slice(0,16)}</code>.</p>}
    <p>The compiled checker evaluated the numbered input below. The download includes the checked general theorems and the input to replay.
      {receipt.answer.steps.length>0?" The implication chain is reconstructed from the rule IDs for independent checking.":""}</p>
    <ol>{[...model.facts,...model.outcomes].map((name,i)=><li key={i}><code>p{i+1}</code> · {name}</li>)}</ol>
    <div className="pa-actions">
      <button className="secondary" onClick={()=>setFull(!full)}>{full?"Show this case":"Show full source"}</button>
      <button className="secondary" onClick={download}>Download Lean file</button>
    </div>
    <pre tabIndex={0} aria-label="Lean source"><code>{full?leanFile(receipt):application(receipt)}</code></pre>
  </details>;
}

type Reader = {
  answer:DocumentAnswer;
  question:string;
  name:string;
  changed:boolean;
  source:Source;
  askAnother:()=>void;
  changeFacts:ReactNode;
  review:ReactNode;
};

// Keep the verdict tied to the receipt. Only a complete short sentence from
// the explanation can share its typography. Never infer a headline from a quote.
function ReaderAnswer({headline,reason,live}:{headline:string;reason:string;live:boolean}){
  const direct=headline==="Yes"||headline==="No";
  const prefixed=direct&&reason.startsWith(headline+". ");
  const text=prefixed?reason.slice(headline.length+2):reason;
  const first=direct&&live?text.match(/^([^.!?\n]{5,49}[.!?])(?:\s+|$)/u)?.[1]:undefined;
  return <div className="reader-answer" role="status" aria-atomic="true" data-explanation={live&&prefixed?"live":undefined}>
    <h1><span data-logic-verdict="">{headline}</span>{direct?".":null}</h1>{" "}
    <span className="reader-reason" data-explanation={live&&!prefixed?"live":undefined}>
      {first&&<span className="reader-key">{first}</span>}
      {text!==first&&<span className="reader-rest">{first?text.slice(first.length):text}</span>}
    </span>
  </div>;
}

export function LogicReplay({model,receipt,reader,note,pages}:{model:PolicyModel;receipt:Receipt;reader?:Reader;note?:string;pages?:{page:number;text:string}[]}) {
  const [index,setIndex]=useState(0);
  const refs=useRef<(HTMLButtonElement|null)[]>([]);
  const {answer:a}=receipt;
  const items=frames(model,receipt,!!pages);
  const frame=items[index];
  const conflict=a.verdict==="conflict";
  const automatic=reader?.answer;
  const incomplete=automatic&&!automatic.explanation;
  const explanation=reader?.changed?null:automatic?.explanation;
  const cited=[...(explanation?.sources??[]),...a.core];
  const headline=incomplete?"Check incomplete":automatic?.task==="explain"&&a.verdict==="clear"?"What the rules say":
    automatic&&a.verdict==="clear"?"No conflict in the rules checked":verdicts[a.verdict];
  const context=conflict?facts(model,a.blocked[0]):model.given;
  const assumesBoth=automatic?.task==="scan"&&!incomplete&&model.rules.filter(r=>r.kind==="rule").length===2&&
    receipt.proof?.names.some(name=>name.startsWith("ifExclusive"));
  const more=conflict&&receipt.proof?receipt.proof.names.filter(n=>/^additionalConflict\d+$/.test(n)).length:0;
  function select(i:number,focus=false){
    if(i<0||i>=items.length)return;
    setIndex(i);
    if(focus)refs.current[i]?.focus();
  }
  const details=<>
    {context.length>0&&<Conditions model={model} values={context}/>}
    <div className="pa-count">Checked locally by Lean · {a.reachable} reachable {a.reachable===1?"situation":"situations"}
      {conflict?" · "+a.blocked.length+" blocked · "+a.core.length+" rules in this conflict":
        a.choices?" · "+a.choices+" compliant "+(a.choices===1?"outcome":"outcomes"):""}</div>
  </>;
  const reasoning=<>
    {model.ranges?.map(({label,cuts},i)=><div className="pa-panel" key={"range"+i} data-thresholds="">
      <h2>{label}</h2>
      <p>{conflict?"These thresholds apply to the same quantity.":"The thresholds differ. The same value can meet one threshold and miss another."}</p>
      {cuts.slice(1).map((c,j)=><div key={j} className="pa-difference">
        <strong>{edge(cuts[j])/2} meets “{cuts[j].strict?"above":"at least"} {cuts[j].bound}” and doesn’t meet “{c.strict?"above":"at least"} {c.bound}”</strong>
        <p>Every value {c.strict?"above":"at least"} {c.bound} also meets the lower threshold.</p>
      </div>)}
      <p className="caption">These examples compare the numerical cutoffs. The cited rules show when each applies.</p>
    </div>)}
    {frame && <section className="pa-panel" aria-label="Logic replay">
      <div className="pa-between"><h2>Logic replay</h2>
        <span className="eyebrow">{conflict?"Choice":"Step"} {index+1} of {items.length}</span></div>
      {conflict&&a.choices>items.length&&<p>Showing {items.length} representative choices out of {a.choices} checked.</p>}
      <div className="pa-replay">
        <div data-logic-list role="group" aria-label="Replay steps">
          {items.map((f,i)=><button key={i} ref={el=>{refs.current[i]=el;}} aria-current={i===index?"step":undefined}
            onClick={()=>select(i)} onKeyDown={e=>{
              const next=({ArrowLeft:i-1,ArrowUp:i-1,ArrowDown:i+1,ArrowRight:i+1,Home:0,End:items.length-1} as Record<string,number>)[e.key];
              if(typeof next==="number"){e.preventDefault();select(next,true);}
            }}><span>{i+1}</span>{f.label}</button>)}
        </div>
        <article aria-live="polite">
          <h3>{frame.title}</h3>
          {a.steps.length&&model.rules[a.steps[index]-1].when.length?
            <Dependencies model={model} steps={a.steps} index={index} jump={i=>select(i,true)}/>:
            <p>{frame.description}</p>}
          {frame.values&&<Conditions model={model} values={frame.values}/>}
          {frame.ids.map(id=><div className="pa-evidence" key={id}>
            <div><Mark size={17}/> Rule {id} · Page {model.rules[id-1].page}</div>
            <blockquote data-logic-quote>{model.rules[id-1].quote}</blockquote>
            <SourceLink rule={model.rules[id-1]} pages={pages}/>
          </div>)}
        </article>
      </div>
      {items.length>1 && <div className="pa-between pa-controls">
        <button disabled={!index} onClick={()=>select(index-1)}><Icon name="back"/>Previous step</button>
        <button className="primary" disabled={index===items.length-1} onClick={()=>select(index+1)}>Next step<Icon name="next"/></button>
      </div>}
    </section>}
    <Observations model={model} answer={a} externalOnly={!!receipt.proof}/>
    <ProvenClaims receipt={receipt} model={model}/>
    <details className="pa-panel pa-scope"><summary>What Lean checked · {model.rules.length} rules</summary>
      <p>These findings cover the modeled rules, choices and assumptions. They cannot verify the interpretation of the text or the state of an account.</p>
      {model.rules.map((r,i)=><article key={i}><b>{r.kind==="scope"?"Scope":"Rule"} {i+1} · Page {r.page}</b>
        <p><ClauseText r={r} model={model}/></p><blockquote>{r.quote}</blockquote></article>)}
    </details>
  </>;
  if(!reader)return <>
    <div className="pa-verdict" data-kind={a.verdict}>
      <div className="pa-answer"><span data-logic-verdict="">{headline}</span><p>{summary(model,receipt)}</p></div>
      {details}
    </div>
    {reasoning}
    <Technical receipt={receipt} model={model}/>
  </>;

  const skipped=reader.source.pages.length-(pages?.length??0);
  const uncertainOrder=reader.source.pages.some(p=>p.issue==="order"&&!p.omit&&!p.edited);
  const edited=reader.source.name&&reader.source.pages.some(p=>p.edited&&!p.omit&&p.text.trim());
  const reason=incomplete?"The explanation could not be verified. The evidence below covers only the extracted rules.":
    explanation?.text??summary(model,receipt);
  return <div className="reader-result">
    <div className="reader-lead">
      <div className="reader-mobile-name">{reader.name}</div>
      <p className="reader-question">{reader.changed?"What if the circumstances change?":reader.question||reader.answer.topic||"Conflict scan"}</p>
      <div className="pa-verdict" data-kind={incomplete?"undetermined":a.verdict}>
        <ReaderAnswer headline={headline} reason={reason} live={!!explanation}/>
        {!reader.changed&&!conflict&&context.length===1&&context[0]>0&&
          !reason.toLowerCase().includes(statement(model,context[0]).toLowerCase())&&
          <p className="reader-premise">{statement(model,context[0])}</p>}
        {reader.changed&&context.length>0&&<Conditions model={model} values={context}/>}
        {automatic?.task==="criteria"&&<p className="pa-qualifier">Meeting the stated criteria does not guarantee approval.</p>}
        {assumesBoth&&<p className="pa-qualifier" data-assumes-both="">This assumes both outcomes can happen together. If only one is possible, the rules conflict.</p>}
        {more>0&&<p className="pa-qualifier">{more} more {more===1?"conflict":"conflicts"} verified. Open the reasoning to see them.</p>}
      </div>
      <p className="reader-limit"><Icon name="info" size={16}/><span>
        {automatic?.partial||skipped>0?"Partial reading. Other sections could change the answer.":"This answer covers the rules checked."}
        {skipped>0&&" "+skipped+(skipped===1?" page was":" pages were")+" excluded or unreadable."}
        {uncertainOrder&&" The PDF layout may affect reading order."}
        {edited&&" Quotes reflect your edits to the document."}
      </span></p>
      <button className="primary" onClick={reader.askAnother}>Ask another question<Icon name="arrow"/></button>
    </div>
    <SourcePassages model={model} pages={pages} cited={cited} name={reader.name} note={note}/>
    <div className="reader-details">
      <details className="reader-logic">
        <summary><Icon name="steps"/>How Asterisk reached this answer</summary>
        <div className="pa-stack">{details}{reasoning}{reader.review}</div>
      </details>
      {reader.changeFacts}
      <Technical receipt={receipt} model={model}/>
    </div>
  </div>;
}
