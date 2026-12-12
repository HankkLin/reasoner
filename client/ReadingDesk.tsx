import {useEffect,useRef,useState} from "react";
import type {PolicyCase} from "./policyExamples.ts";
import {emptySource,localDraft,openSource,selectedPages,type Source} from "./policySource.ts";
import {Icon} from "./Controls.tsx";
import {selection} from "../server/shared/translation.ts";
import {matchesReceipt} from "../server/shared/evidence.ts";
import type {DocumentAnswer} from "../server/shared/documentAnswer.ts";
import {SourceLink} from "./ExploreDocument.tsx";

type Props={source:Source;update:(s:Source)=>void;review:(next:PolicyCase,answer?:DocumentAnswer,reused?:boolean)=>void;transferredFile?:File;
  cache:Map<string,DocumentAnswer>};

export function ReadingDesk({source:s,update,review,transferredFile,cache}:Props) {
  const [index,go]=useState(0);
  const [error,fail]=useState("");
  const [gap,setGap]=useState<{page:number;quote:string}[]>();
  const issue=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(error)issue.current?.focus();},[error]);
  const [loading,reading]=useState(false);
  const [sending,send]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  const request=useRef<AbortController|undefined>(undefined);
  const pending=useRef<AbortController|undefined>(undefined);
  useEffect(()=>{
    if(transferredFile)void read(transferredFile);
    return ()=>request.current?.abort();
  },[]);
  const current=s.pages[index]??s.pages[0],pdf=s.file==="pdf";
  const picked=selectedPages(s),all=picked.length===s.pages.length;
  const empty=picked.filter(p=>!p.text.trim());
  const incomplete=!picked.length||loading||sending;
  const readable=picked.filter(p=>p.text.trim());
  const selectionCheck=selection.safeParse({pages:readable,question:s.question});
  const warning=!selectionCheck.success&&picked.length&&!empty.length ? s.question.trim().length>800?
    "Use a shorter question (up to 800 characters).":"The extracted document exceeds 8 MB. Try a smaller file." : "";
  function edit(patch:Partial<Source>){
    setGap(undefined);
    request.current?.abort();
    reading(false);
    send(false);
    fail("");
    update({...s,...patch});
  }
  function editPage(change:Partial<typeof current>){
    edit({pages:s.pages.map(p=>p.page===current.page?{...p,...change}:p)});
  }
  async function read(f:File) {
    setGap(undefined);
    request.current?.abort();
    send(false);
    const controller=new AbortController();
    request.current=controller;
    reading(true);fail("");
    try {
      const next=await openSource(f,controller.signal);
      if(controller.signal.aborted)return;
      update({...next,question:s.question,name:f.name});
      const first=next.pages.findIndex(p=>p.issue);
      go(Math.max(0,first));
    }catch(e){
      if(!controller.signal.aborted)fail((e as Error).message);
    }finally{if(!controller.signal.aborted)reading(false);}
  }
  function local(){
    try{
      review({title:"Your document",origin:"Manual",question:s.question.trim(),model:localDraft(s),pages:picked,
        note:all?"Build or review the formal rules. Include exceptions and definitions.":"Only the selected pages are in scope."});
    }catch(e){fail((e as Error).message);}
  }
  async function analyze(refresh=false){
    if(incomplete||!selectionCheck.success||!readable.length||pending.current&&!pending.current.signal.aborted)return;
    setGap(undefined);send(true);fail("");
    const controller=new AbortController();
    request.current=controller;
    pending.current=controller;
    const selected=selectionCheck.data;
    try{
      if(refresh)cache.delete(selected.question);
      let result=cache.get(selected.question);
      const reused=!!result;
      if(!result){
        const response=await fetch("./api/analyze-document",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({...selected,consent:"analyze"}),
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(132000)])});
        const data=await response.json();
        if(controller.signal.aborted)return;
        if(!response.ok){
          if(response.status===422)setGap(Array.isArray(data.evidence)?data.evidence.slice(0,3).filter((item:{page:number;quote:string})=>
            typeof item?.quote==="string"&&item.quote&&selected.pages.some(p=>p.page===item.page&&p.text.includes(item.quote))):[]);
          fail(typeof data.error==="string"?data.error:"Analysis unavailable. Try again shortly.");
          return;
        }
        result=data as DocumentAnswer;
      }
      const answers=[result,...(result.others??[])];
      if(answers.length>2||result.others?.some(a=>a.others))throw Error();
      for(const {model,receipt} of answers){
        if(!receipt.proof||!await matchesReceipt(model,receipt)||model.rules.some(r=>!selected.pages.some(p=>p.page===r.page&&p.text.includes(r.quote))))throw Error();
      }
      if(controller.signal.aborted)return;
      if(answers.every(a=>a.explanation)&&!result.unchecked?.length&&!reused){
        if(cache.size>=6)cache.delete(cache.keys().next().value!);
        cache.set(selected.question,result);
      }
      const {model}=result;
      const note=readingNote(s,selected.pages.length,result);
      review({title:"Your document",origin:"Document",question:model.ask||result.task==="explain"?selected.question:"",model,pages:selected.pages,note},result,reused);
    }catch{
      if(!controller.signal.aborted)fail("The analysis could not be verified. Your document is still here. Try again.");
    }finally{
      if(pending.current===controller)pending.current=undefined;
      if(!controller.signal.aborted)send(false);
    }
  }
  return <section className="pa-panel pa-desk" aria-label="Document reader" onDragOver={e=>e.preventDefault()}
    onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f&&!sending)void read(f);}}>
    <div className="pa-between">
      <h2>Your document</h2>
      <input hidden tabIndex={-1} ref={input} aria-label="Open policy file" type="file" accept=".txt,.md,.pdf"
        onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void read(f);}}/>
      <div className="pa-actions">
        {(pdf||current.text||loading)&&<button onClick={()=>{go(0);edit(emptySource());}}>Clear</button>}
        <button className="secondary" onClick={()=>input.current?.click()}>Open a file</button>
      </div>
    </div>
    {loading&&<p role="status">Reading locally…</p>}
    {sending&&<div role="status" className="pa-warning">Reading the policy and checking possible outcomes…
      <button onClick={()=>edit({})}>Cancel analysis</button></div>}
    {error&&<div role="alert" tabIndex={-1} ref={issue} className="pa-warning pa-gap">
      {gap&&<strong>No verified answer</strong>}<div>{error}</div>
      {!!gap?.length&&<details open><summary>Related passages</summary>
        {gap.map((r,i)=><blockquote key={i}>{r.quote}<footer>Page {r.page} <SourceLink rule={r} pages={readable}/></footer></blockquote>)}
      </details>}
      <button onClick={()=>{setGap(undefined);fail("");}}>Dismiss</button></div>}
    {s.name&&<div className="pa-file" data-pages="">
      <div><b>{s.name}</b><small>{s.pages.length} {s.pages.length===1?"page":"pages"} · {readable.reduce((n,p)=>n+p.text.length,0).toLocaleString()} characters</small></div>
      {empty.length>0&&<p className="pa-warning">{empty.length} unreadable {empty.length===1?"page":"pages"} will be excluded.</p>}
      {!all&&<p>Only {picked.length} of {s.pages.length} pages included.</p>}
    </div>}
    <details key={s.name??"paste"} className="pa-preview" open={!s.name||undefined}>
      <summary hidden={!s.name}>Preview text</summary>
    {pdf&&<div className="pa-paging">
      <div className="pa-between">
        <strong>{s.pages.length} {s.pages.length===1?"page":"pages"}</strong>
        <select aria-label="Go to page" value={current.page} onChange={e=>go(Number(e.target.value)-1)}>
          {s.pages.map(p=><option key={p.page} value={p.page}>Page {p.page}{p.omit?" · excluded":p.edited?" · edited":p.issue?" · review":""}</option>)}
        </select>
        <div className="pa-actions">
          <button aria-label="Previous page" disabled={current.page===1} onClick={()=>go(current.page-2)}><Icon name="back"/></button>
          <button aria-label="Next page" disabled={current.page===s.pages.length} onClick={()=>go(current.page)}><Icon name="next"/></button>
        </div>
      </div>
      <label><input type="checkbox" checked={!current.omit} onChange={e=>editPage({omit:!e.target.checked})}/> Include page {current.page}</label>
      {s.pages.length>1&&<div className="pa-actions">
        <button onClick={()=>edit({pages:s.pages.map(p=>({...p,omit:current.page!==p.page}))})}>Only this page</button>
        {!all&&<button onClick={()=>edit({pages:s.pages.map(p=>({...p,omit:false}))})}>Include all pages</button>}
      </div>}
      {current.issue&&<p className="pa-warning">{current.issue==="order"?"The layout may affect reading order. You can still analyze this PDF.":
        "This page has no readable text. It will be skipped unless you add text."}</p>}
    </div>}
    <textarea aria-label="Document text" spellCheck={false} autoComplete="off" rows={pdf?8:5}
      placeholder="Drop a PDF, TXT or Markdown file here, or paste the text." value={current.text}
      onChange={e=>editPage({text:e.target.value,edited:true})}/>
    {pdf&&<>
      {!all&&<p>Review covers {picked.length} of {s.pages.length} pages. Excluded pages may contain exceptions.</p>}
      {empty.length>0&&<p className="pa-warning">{empty.length} unreadable {empty.length===1?"page":"pages"} will be skipped.
        <button onClick={()=>go(empty[0].page-1)}>Go to page {empty[0].page}</button></p>}
    </>}
    </details>
    <label className="pa-question">Your question <span>Optional · leave blank to scan for conflicts</span>
      <textarea rows={2} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void analyze();}}} value={s.question} autoComplete="off" placeholder="Will I keep this benefit if my plan changes?"
        onChange={e=>edit({question:e.target.value})}/></label>
    {warning&&<p className="pa-warning">{warning}</p>}
    <div className="pa-between pa-controls">
      <span>{cache.has(s.question.trim())?"This question is saved in this tab. No additional charge.":"Analyze sends the text and question to an AI service. API charges apply."}</span>
      {cache.has(s.question.trim())&&<button className="secondary" disabled={incomplete||!selectionCheck.success}
        onClick={()=>analyze(true)}>Read again · API charges apply</button>}
      <button className="primary" disabled={incomplete||!selectionCheck.success} onClick={()=>analyze()}>
        {sending?"Analyzing…":"Analyze"}<Icon name="arrow"/></button>
    </div>
    <details><summary>Advanced · enter rules manually</summary>
      <button className="secondary" disabled={incomplete||!!empty.length} onClick={local}>Review locally</button>
      <p>Build rules manually or use one line per rule. An arrow means “requires”, &amp; joins conditions and ! means “false”. Match statement names exactly.</p>
      <pre>{"Final -> Notify\nNotify -> Give reason\nConfidential & !Consent -> !Give reason"}</pre>
    </details>
  </section>;
}

export function readingNote(s:Source,count:number,{uncited,assumptions}:DocumentAnswer){
  const pdf=s.file==="pdf";
  const omitted=s.pages.length-count;
  return [...(omitted?[`${omitted} pages excluded or unreadable.`]:[]),
    ...(pdf&&s.pages.some(p=>p.edited&&!p.omit)?["Quotes reflect edited text."]:[]),
    ...(pdf&&s.pages.some(p=>p.issue==="order"&&!p.omit&&!p.edited)?["The PDF layout may affect reading order."]:[]),
    ...(uncited.length?["No cited clauses on pages "+uncited.join(", ")+"."]:[]),...assumptions].join(" ");
}
