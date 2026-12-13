import "./validation.ts";
import {useEffect,useRef,useState} from "react";
import {Icon,Mark} from "./Controls.tsx";
import {policyExamples,type PolicyCase} from "./policyExamples.ts";
import {LogicReplay,ClauseText,Conditions} from "./LogicReplay.tsx";
import {ReadingDesk,readingNote} from "./ReadingDesk.tsx";
import {ChangeFacts} from "./ExploreDocument.tsx";
import {PolicyEditor} from "./PolicyEditor.tsx";
import {emptySource,type Source} from "./policySource.ts";
import {verdicts,type DocumentAnswer} from "../server/shared/documentAnswer.ts";
import type {Transfer} from "./ReviewTransfer.ts";
import {matchesReceipt,type Receipt} from "../server/shared/evidence.ts";
import {statement,type PolicyModel} from "../server/shared/policy.ts";
import "./analysis.css";
import "./reader.css";

// The sample fills the ordinary form. No interpretation or answer is preloaded.
const handbook:Source={
  file:"text",name:"Maple Hall · Sample handbook.txt",question:"Can my guest stay four nights in a row?",
  pages:[{page:1,text:[
    "Overnight guests",
    "Guests may stay for one or two consecutive nights without prior approval.",
    "With written approval from the residence manager before arrival, a guest may stay a third night. Otherwise, the limit is two nights.",
    "No guest may stay more than three consecutive nights, even with written approval.",
    "Evening check-in",
    "Hosts must write every evening visitor’s full name on the public sign-in sheet.",
    "If an evening visitor requests private check-in, the host must leave that visitor’s name off the public sign-in sheet.",
    "Pets in residence",
    "Residents must obtain written permission from the residence manager before bringing a pet into their room."
  ].join("\n\n")}]
};

function Samples({choose}:{choose:(c:PolicyCase)=>void}){
  return <div className="pa-samples">
    <button className="pa-featured" aria-label="GitHub forks" onClick={()=>choose(policyExamples.github)}>
      <span className="eyebrow"><Mark size={17}/> Change one fact</span>
      <strong>GitHub forks</strong><span>{policyExamples.github.question}</span>
      <span className="pa-link">Try the fork example <Icon name="arrow"/></span>
    </button>
    <button aria-label="School privacy" onClick={()=>choose(policyExamples.school)}>
      <span className="eyebrow"><Mark size={17}/> Scan for conflicts</span>
      <strong>School privacy</strong><span>Can a school notify guardians and protect confidential information?</span>
      <span className="pa-link">Try a scan <Icon name="arrow"/></span>
    </button>
    <button aria-label="Pro to Plus" onClick={()=>choose(policyExamples.plan)}>
      <span className="eyebrow"><Mark size={17}/> Ask a question</span>
      <strong>Pro to Plus</strong><span>{policyExamples.plan.question}</span>
      <span className="pa-link">Try a question <Icon name="arrow"/></span>
    </button>
  </div>;
}

export default function Analyze({link,sourceAtOpen,consumed}:{link:string;sourceAtOpen?:Transfer;consumed:()=>void}){
  const [session,setSession]=useState<PolicyCase|undefined>(()=>link==="#analyze/plan"?policyExamples.plan:
    link==="#analyze/school"?policyExamples.school:link==="#analyze/github"?policyExamples.github:undefined);
  const [result,setResult]=useState<{receipt:Receipt;model:PolicyModel;changed:boolean;answer?:DocumentAnswer;reused?:boolean;
    original?:{model:PolicyModel;receipt:Receipt};restored?:boolean}>();
  const [cache]=useState(()=>new Map<string,DocumentAnswer>());
  const [scan,setScan]=useState<DocumentAnswer>();
  const [busy,setBusy]=useState(false);
  const [source,setSource]=useState<Source>(()=>sourceAtOpen?
    {...emptySource(),question:sourceAtOpen.question,pages:[{page:1,text:sourceAtOpen.text}]}:emptySource());
  const [pasting,setPasting]=useState(!!sourceAtOpen?.text&&!sourceAtOpen.file);
  const [pending,setPending]=useState(false);
  // An explicit Back from a follow-up restores the previous checked question,
  // including a blank scan. Never put document contents in browser history.
  const [followFrom,setFollowFrom]=useState<string>();
  const follow=followFrom!==undefined;
  useEffect(()=>{if(sourceAtOpen)consumed();},[]);
  function updateSource(next:Source){
    // Each page edit, exclusion, new file or reset replaces the page list.
    // Only changes to the question preserve previous answers in this tab.
    if(next.pages!==source.pages){
      cache.clear();
      if(follow)discardAnswer();
    }
    setSource(next);
  }
  const [editing,edit]=useState(false);
  const [error,setError]=useState("");
  const current=useRef<AbortController|undefined>(undefined);
  const top=useRef<HTMLDivElement>(null);
  useEffect(()=>()=>current.current?.abort(),[]);
  function reveal(){
    requestAnimationFrame(()=>{
      if(top.current?.offsetParent){window.scrollTo(0,0);top.current.focus({preventScroll:true});}
    });
  }
  function discardAnswer(){
    current.current?.abort();
    setFollowFrom(undefined);
    setBusy(false);setError("");setResult(undefined);setSession(undefined);setScan(undefined);
    edit(false);
  }
  function open(next?:PolicyCase,shouldEdit=false){
    discardAnswer();
    setSession(next);edit(shouldEdit);
    if(!top.current?.closest("[hidden]"))history.replaceState(null,"","#analyze");
    reveal();
  }
  function askAnother(){
    current.current?.abort();
    setError("");setBusy(false);
    setFollowFrom(source.question);
    updateSource({...source,question:""});
    focusQuestion();
  }
  function focusQuestion(){
    requestAnimationFrame(()=>{
      window.scrollTo(0,0);
      top.current?.querySelector<HTMLTextAreaElement>(".pa-question textarea")?.focus({preventScroll:true});
    });
  }
  function back(){
    if(follow){
      updateSource({...source,question:followFrom});
      setFollowFrom(undefined);reveal();
    }else if(session){
      open();
      if(result?.answer)focusQuestion();
    }else setPasting(false);
  }
  function reset(){
    updateSource(emptySource());setPasting(false);open();
  }
  async function check(model:PolicyModel,changed=false,answer?:DocumentAnswer){
    current.current?.abort();
    const controller=new AbortController();
    current.current=controller;
    setBusy(true);setError("");
    try{
      const response=await fetch("./api/reason",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(answer?{model,mode:"hypothetical"}:{model,confirmed:true}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(8500)])});
      if(!response.ok)throw Error();
      const receipt:Receipt=await response.json();
      if((answer&&!receipt.proof)||!await matchesReceipt(model,receipt))throw Error();
      if(controller.signal.aborted)return;
      const original=changed&&result?(result.original??{model:result.model,receipt:result.receipt}):undefined;
      setResult({receipt,model,changed,answer,original});reveal();
    }catch{
      if(!controller.signal.aborted)setError("The local Lean check did not finish. No new result was applied. Check that the local server is running and retry.");
    }finally{
      if(!controller.signal.aborted)setBusy(false);
    }
  }
  const m=session?.model;
  const hasText=!!source.pages[0]?.text;
  const automatic=!follow&&result?.answer;
  const manual=session&&!follow&&!automatic;
  const fileLabel=source.name??"Pasted text";
  const suggestion=session?.suggestion;
  const factChange=suggestion?.factChange;
  const whatIf=suggestion&&result&&m&&<section className="pa-panel pa-what">
    <div><h2>{factChange?(result.changed?factChange.changedTitle:factChange.title):"What if the rule changes?"}</h2>
      <p role="status">{result.changed&&factChange?factChange.detail:suggestion.explain}</p></div>
    <button className="primary" disabled={busy} onClick={()=>check(result.changed?m:suggestion.model,!result.changed)}>
      {result.changed?"Undo change":suggestion.action}<Icon name={result.changed?"reset":"arrow"}/></button>
  </section>;
  const confirmCheck=m&&<button className="primary" disabled={busy||!!m.unresolved.length} onClick={()=>check(m)}>
    {m.ask?"Confirm and check":"Confirm and scan"}<Icon name="arrow"/></button>;
  return <div className="pa reader" tabIndex={-1} ref={top}>
    <header className="reader-bar">
      {!pending&&(session||pasting&&!hasText)&&<button className="reader-back" onClick={back}><Icon name="arrow"/>Back</button>}
      <div className="brand"><Mark size={25}/>Asterisk</div>
      {automatic&&<span className="reader-file">{fileLabel}</span>}
      {!pending&&(session||source.name||hasText?
        <button className="reader-action" onClick={reset}>{manual?"New analysis":"New document"}</button>:
        !pasting&&<button className="reader-action" onClick={()=>{
          updateSource({...handbook,question:source.question||handbook.question});
          focusQuestion();
        }}>Try a sample<Icon name="arrow" size={16}/></button>)}
    </header>
    {!session||!m||follow?<div className="reader-form">
      <h1>{follow?"Ask another question":"What do the rules say?"}</h1>
      <ReadingDesk transferredFile={sourceAtOpen?.file} source={source} cache={cache} update={updateSource}
        onRefresh={question=>{if(followFrom?.trim()===question)discardAnswer();}}
        sample={source.pages===handbook.pages} pasting={pasting} onPasteMode={setPasting} onPending={setPending} review={(next,answer,reused)=>{
        open(next,next.origin==="Manual");
        if(answer){
          setResult({receipt:answer.receipt,model:next.model,answer,changed:false,reused});
          if(answer.topic)setScan(answer);
        }
      }}/>
      <details className="pa-examples" hidden={pending}><summary>Explore examples</summary><Samples choose={open}/>
      <p className="caption">Lean checks these prepared examples locally. School privacy and Pro to Plus are fictional.</p></details>
    </div>:<div className={automatic?"reader-report":"reader-manual"}>
      {!automatic&&<h1>{session.question||"Can every rule be followed?"}</h1>}
      {editing?<PolicyEditor session={session} save={open} close={()=>open(m.rules.length?session:undefined)}/>:
      result?<div className="pa-stack">
        {scan?.others&&<div className="pa-topics" role="group" aria-label="Checked topics">
          {[scan,...scan.others].map((answer,i)=><button key={i} disabled={busy}
            aria-pressed={answer===result.answer} onClick={()=>{
              if(result.answer===answer)return;
              setError("");
              setSession({...session,model:answer.model,note:readingNote(source,session.pages!.length,answer)});
              setResult({answer,model:answer.model,receipt:answer.receipt,changed:false,reused:result.reused});
            }}>
            <strong>{answer.topic}</strong><span>{!answer.explanation?"Check incomplete":answer.receipt.answer.verdict==="clear"?
              "No conflict in checked rules":verdicts[answer.receipt.answer.verdict]}</span>
          </button>)}
        </div>}
        {!!scan?.unchecked?.length&&<div className="pa-warning">Could not verify a separate result for {scan.unchecked.join(", ")}.</div>}
        {result.changed&&result.answer?<div className="reader-changed pa-between" role="status">
          <span>Hypothetical case · The original rules are unchanged.</span>
          <button className="secondary" disabled={busy} onClick={()=>{setError("");setResult({receipt:result.answer!.receipt,model:m,changed:false,restored:true,answer:result.answer});reveal();}}>Restore original answer</button>
        </div>:result.changed&&!factChange&&<div className="pa-warning" role="status">Testing a change · The original policy is unchanged.</div>}
        {result.reused&&<p role="status" className="caption">Reopened from this tab · No additional charge</p>}
        <LogicReplay key={result.receipt.modelId} original={result.original} model={result.model} receipt={result.receipt} note={session.note} pages={session.pages}
          afterVerdict={factChange&&whatIf}
          reader={result.answer?{answer:result.answer,question:session.question,name:fileLabel,changed:result.changed,restored:result.restored,
            source,askAnother,changeFacts:result.answer.explanation&&<ChangeFacts model={result.model} original={m}
              busy={busy} apply={next=>check(next,true,result.answer)}/>,
            review:<details className="reader-review"><summary>Review the interpretation</summary>
              <button onClick={()=>open(session)}>Review original rules</button>
              <button onClick={()=>open(session,true)}>Edit rules</button></details>}:undefined}/>
        {!factChange&&whatIf}
        {!result.answer&&<div className="pa-actions"><button className="secondary" onClick={()=>open(session)}><Icon name="back"/>Review original rules</button>
          <button className="secondary" onClick={()=>open(session,true)}>Edit rules</button>
          {session.pages&&<button onClick={()=>open()}>Back to document</button>}</div>}
      </div>:<section className="pa-panel">
        <div className="pa-between"><h2>Review the rules</h2><span className="eyebrow">{m.ask?"Question":"Conflict scan"}</span></div>
        {session.sourceLink&&<a className="pa-link" target="_blank" rel="noreferrer" href={session.sourceLink.url}>{session.sourceLink.label}</a>}
        {session.note&&<p>{session.note}</p>}
        {session.origin==="Document"&&<p>Check the source and interpretation side by side below. Only the listed rules are included. Correct missing terms or exceptions before continuing.</p>}
        {m.unresolved.length>0&&<div className="pa-warning"><strong>Edit rules to resolve these points</strong>
          <ul>{m.unresolved.map((item,i)=><li key={i}>{item}</li>)}</ul></div>}
        {m.given.length>0&&<Conditions model={m} values={m.given}/>}
        <div className="pa-actions">
          {factChange&&confirmCheck}
          <button className="secondary" onClick={()=>open(session,true)}>Edit rules</button>
          {session.pages&&<button onClick={()=>open()}>Back to document</button>}
        </div>
        <div className="pa-review">{m.rules.map((r,i)=><article key={i}>
          <span>{i+1}</span><div><div>{session.pages&&<b>Page {r.page} · </b>}{r.kind==="scope"&&<b>Scope · </b>}{r.quote}</div>
          <small><ClauseText r={r} model={m}/></small></div>
        </article>)}</div>
        {!factChange&&<div className="pa-between pa-controls">
          <span>{m.ask?"Check whether “"+statement(m,m.ask)+"” follows.":"Check every combination of the listed conditions."}</span>
          {confirmCheck}
        </div>}
      </section>}
      {busy&&<p role="status">Checking these rules with Lean…</p>}
      {error&&<p className="pa-warning" role="alert">{error}</p>}
    </div>}
  </div>;
}
