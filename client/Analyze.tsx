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

function Samples({choose}:{choose:(c:PolicyCase)=>void}){
  return <div className="pa-samples">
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
    link==="#analyze/school"?policyExamples.school:undefined);
  const [result,setResult]=useState<{receipt:Receipt;model:PolicyModel;changed:boolean;answer?:DocumentAnswer;reused?:boolean}>();
  const [cache]=useState(()=>new Map<string,DocumentAnswer>());
  const [scan,setScan]=useState<DocumentAnswer>();
  const [busy,setBusy]=useState(false);
  const [source,setSource]=useState<Source>(()=>sourceAtOpen?
    {...emptySource(),question:sourceAtOpen.question,pages:[{page:1,text:sourceAtOpen.text}]}:emptySource());
  useEffect(()=>{if(sourceAtOpen)consumed();},[]);
  function updateSource(next:Source){
    // Each page edit, exclusion, new file or reset replaces the page list.
    // Only changes to the question preserve previous answers in this tab.
    if(next.pages!==source.pages)cache.clear();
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
  function open(next?:PolicyCase,shouldEdit=false){
    current.current?.abort();
    setBusy(false);setError("");setResult(undefined);setSession(next);setScan(undefined);
    edit(shouldEdit);
    history.replaceState(null,"","#analyze");
    reveal();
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
      setResult({receipt,model,changed,answer});reveal();
    }catch{
      if(!controller.signal.aborted)setError("The local Lean check did not finish. No new result was applied. Check that the local server is running and retry.");
    }finally{
      if(!controller.signal.aborted)setBusy(false);
    }
  }
  const m=session?.model;
  return <div className="pa" tabIndex={-1} ref={top}>
    <div className="pa-between pa-top">
      <span className="eyebrow"><Mark size={17}/> {session?session.origin==="Document"?"Document analysis":session.origin+" · "+session.title:"Document analysis"}</span>
      {session&&<button onClick={()=>{updateSource(emptySource());open();}}><Icon name="reset" size={16}/>New analysis</button>}
    </div>
    {!session||!m?<><h1>What do the rules say?</h1>
      <p className="lead">Look for a conflict or ask a specific question. Follow each conclusion back to the words that support it.</p>
      <ReadingDesk transferredFile={sourceAtOpen?.file} source={source} cache={cache} update={updateSource} review={(next,answer,reused)=>{
        open(next,next.origin==="Manual");
        if(answer){
          setResult({receipt:answer.receipt,model:next.model,answer,changed:false,reused});
          if(answer.topic)setScan(answer);
        }
      }}/>
      <details className="pa-examples"><summary>Explore examples</summary><Samples choose={open}/>
      <p className="caption">These fictional policies have been structured for review. Lean checks the rules on this device.</p></details>
    </>:<>
      <h1>{result?.changed&&result.answer?"What if the circumstances change?":session.question||(scan?"Findings in selected rules":"Can every rule be followed?")}</h1>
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
        {result.changed&&result.answer?<div className="pa-warning pa-between" role="status">
          <span>Hypothetical case · Original answer was “{verdicts[result.answer.receipt.answer.verdict]}”</span>
          <button className="secondary" disabled={busy} onClick={()=>{setError("");setResult({receipt:result.answer!.receipt,model:m,changed:false,answer:result.answer});reveal();}}>Restore original answer</button>
        </div>:result.changed&&<div className="pa-warning" role="status">Testing a change · The original policy is unchanged.</div>}
        {result.reused&&<p role="status" className="caption">Reopened from this tab · No additional charge</p>}
        <LogicReplay key={result.receipt.modelId} model={result.model} receipt={result.receipt} automatic={result.changed?undefined:result.answer} note={session.note} pages={session.pages}/>
        {result.answer?.explanation&&<ChangeFacts key={"conditions-"+result.receipt.modelId} model={result.model} original={m}
          busy={busy} apply={next=>check(next,true,result.answer)}/>}
        {session.suggestion&&<section className="pa-panel pa-what">
          <div><h2>What if the rule changes?</h2><p>{session.suggestion.explain}</p></div>
          <button className="primary" disabled={busy} onClick={()=>check(result.changed?m:session.suggestion!.model,!result.changed)}>
            {result.changed?"Undo change":session.suggestion.action}<Icon name={result.changed?"reset":"arrow"}/></button>
        </section>}
        {result.answer&&<div className="pa-actions">
          <button className="primary" onClick={()=>{updateSource({...source,question:""});open();requestAnimationFrame(()=>top.current?.querySelector<HTMLTextAreaElement>(".pa-question textarea")?.focus());}}>Ask another question<Icon name="arrow"/></button>
          <button onClick={()=>open()}>Back to document</button>
        </div>}
        {result.answer?<details className="pa-panel"><summary>Advanced · review the interpretation</summary>
          <button onClick={()=>open(session)}>Review original rules</button>
          <button onClick={()=>open(session,true)}>Edit rules</button></details>:
        <div className="pa-actions"><button className="secondary" onClick={()=>open(session)}><Icon name="back"/>Review original rules</button>
          <button className="secondary" onClick={()=>open(session,true)}>Edit rules</button>
          {session.pages&&<button onClick={()=>open()}>Back to document</button>}</div>}
      </div>:<section className="pa-panel">
        <div className="pa-between"><h2>Review the rules</h2><span className="eyebrow">{m.ask?"Question":"Conflict scan"}</span></div>
        {session.note&&<p>{session.note}</p>}
        {session.origin==="Document"&&<p>Check the source and interpretation side by side below. Only the listed rules are included. Correct missing terms or exceptions before continuing.</p>}
        {m.unresolved.length>0&&<div className="pa-warning"><strong>Edit rules to resolve these points</strong>
          <ul>{m.unresolved.map((item,i)=><li key={i}>{item}</li>)}</ul></div>}
        <div className="pa-actions">
          <button className="secondary" onClick={()=>open(session,true)}>Edit rules</button>
          {session.pages&&<button onClick={()=>open()}>Back to document</button>}
        </div>
        {m.given.length>0&&<Conditions model={m} values={m.given}/>}
        <div className="pa-review">{m.rules.map((r,i)=><article key={i}>
          <span>{i+1}</span><div><div>{session.pages&&<b>Page {r.page} · </b>}{r.kind==="scope"&&<b>Scope · </b>}{r.quote}</div>
          <small><ClauseText r={r} model={m}/></small></div>
        </article>)}</div>
        <div className="pa-between pa-controls">
          <span>{m.ask?"Check whether “"+statement(m,m.ask)+"” follows.":"Check every combination of the listed conditions."}</span>
          <button className="primary" disabled={busy||!!m.unresolved.length} onClick={()=>check(m)}>{m.ask?"Confirm and check":"Confirm and scan"}<Icon name="arrow"/></button>
        </div>
      </section>}
      {busy&&<p role="status">Checking these rules with Lean…</p>}
      {error&&<p className="pa-warning" role="alert">{error}</p>}
    </>}
  </div>;
}
