import {useEffect,useId,useRef,useState} from "react";
import type {PolicyCase} from "./policyExamples.ts";
import {emptySource,localDraft,openSource,selectedPages,type Source} from "./policySource.ts";
import {Icon,Mark} from "./Controls.tsx";
import {selection} from "../server/shared/translation.ts";
import {matchesReceipt} from "../server/shared/evidence.ts";
import type {DocumentAnswer} from "../server/shared/documentAnswer.ts";
import {SourceLink} from "./ExploreDocument.tsx";
import "./reader-input.css";

type Props={source:Source;update:(s:Source)=>void;review:(next:PolicyCase,answer?:DocumentAnswer,reused?:boolean)=>void;transferredFile?:File;
  cache:Map<string,DocumentAnswer>;sample?:boolean;onPending?:(value:boolean)=>void;
  pasting:boolean;onPasteMode:(value:boolean)=>void;onRefresh:(question:string)=>void};

const sampleQuestions=[
  ["Four nights","Can my guest stay four nights in a row?"],
  ["Three nights","Can my guest stay three nights in a row?"],
  ["Two nights","Can my guest stay two nights in a row?"],
  ["Pet permission","Is written permission enough to bring a pet?"]
];

export function ReadingDesk({source:s,update,review,transferredFile,cache,sample,onPending,pasting,onPasteMode,onRefresh}:Props) {
  const [index,go]=useState(0);
  const [error,fail]=useState("");
  const [gap,setGap]=useState<{page:number;quote:string}[]>();
  const issue=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(error)issue.current?.focus();},[error]);
  // The header can replace the source without remounting this editor.
  useEffect(()=>{setGap(undefined);fail("");},[s.pages]);
  const [loading,reading]=useState(false);
  const [sending,send]=useState(false);
  const [dragging,highlight]=useState(false);
  const busy=loading||sending;
  useEffect(()=>{
    onPending?.(busy);
    return ()=>{if(busy)onPending?.(false);};
  },[busy,onPending]);
  const id=useId();
  const question=useRef<HTMLTextAreaElement>(null);
  const editor=useRef<HTMLTextAreaElement>(null);
  const choose=useRef<HTMLButtonElement>(null);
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
  const incomplete=!picked.length||busy;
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
  function remove(){
    go(0);
    onPasteMode(false);
    edit({...emptySource(),name:undefined,question:s.question});
    requestAnimationFrame(()=>choose.current?.focus());
  }
  function setQuestion(value:string){
    edit({question:value});
    question.current?.focus();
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
      onPasteMode(false);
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
      if(refresh){
        cache.delete(selected.question);
        onRefresh(selected.question);
      }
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
  const saved=cache.has(s.question.trim());
  return <section className="pa-desk" aria-label="Document reader" data-dragging={dragging||undefined}
    onDragOver={e=>{if(e.dataTransfer.types.includes("Files")){e.preventDefault();highlight(!busy);}}}
    onDragLeave={e=>{if(!(e.relatedTarget instanceof Node&&e.currentTarget.contains(e.relatedTarget)))highlight(false);}}
    onDrop={e=>{
      const f=e.dataTransfer.files[0];
      highlight(false);
      if(f){e.preventDefault();if(!busy)void read(f);}
    }}>
    <input hidden tabIndex={-1} ref={input} aria-label="Open policy file" type="file" accept=".txt,.md,.pdf" disabled={busy}
      onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void read(f);}}/>
    {pasting?<div className="reader-paste pa-between">
      <label htmlFor={id+"-text"}>Document text</label>
      <button className="reader-link" disabled={busy} onClick={remove}>Use a file instead</button>
    </div>:<div className="reader-drop" data-pages={s.name?"":undefined}>
      <div className="reader-papers" aria-hidden="true"><span/><span><Mark size={17}/></span></div>
      {s.name?<><div className="reader-file-info">
        <strong>{s.name}</strong>
        <p>{pdf?"PDF":/\.md$/i.test(s.name)?"Markdown":"Text"} &nbsp; · &nbsp; {s.pages.length} {s.pages.length===1?"page":"pages"} · {readable.reduce((n,p)=>n+p.text.length,0).toLocaleString()} characters</p>
      </div>
      <div className="reader-replace">
        <button className="reader-link" disabled={busy} onClick={()=>input.current?.click()}>Replace</button>
        <button className="reader-link" disabled={busy} onClick={remove}>Remove</button>
      </div></>:<>
        <div className="reader-file-info">
          <div className="reader-choose">
            <button className="primary" ref={choose} disabled={busy} onClick={()=>input.current?.click()}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>
              </svg>Choose a file
            </button>
            <span>or drop it here</span>
          </div>
          <p>PDF up to 50 MB &nbsp; · &nbsp; TXT or Markdown up to 2 MB</p>
        </div>
        <button className="reader-link" disabled={busy} onClick={()=>{
          edit({});onPasteMode(true);requestAnimationFrame(()=>editor.current?.focus());
        }}>Paste text</button>
      </>}
    </div>}
    {loading&&<div className="reader-wait">
      <span role="status">Reading the file on this device…</span>
      <button className="reader-link" onClick={()=>edit({})}>Cancel reading</button>
    </div>}
    {error&&<div role="alert" tabIndex={-1} ref={issue} className="pa-warning pa-gap">
      {gap&&<strong>No verified answer</strong>}<div>{error}</div>
      {!!gap?.length&&<details open><summary>Related passages</summary>
        {gap.map((r,i)=><blockquote key={i}>{r.quote}<footer>Page {r.page} <SourceLink rule={r} pages={readable}/></footer></blockquote>)}
      </details>}
      <button onClick={()=>{setGap(undefined);fail("");}}>Dismiss</button></div>}
    {s.name&&<>
      {empty.length>0&&<p className="pa-warning">{empty.length} unreadable {empty.length===1?"page":"pages"} will be excluded.</p>}
      {!all&&<p className="pa-warning">Only {picked.length} of {s.pages.length} pages included.</p>}
    </>}
    {(s.name||pasting)&&<details key={s.name??"paste"} className="pa-preview" open={!s.name||undefined}>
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
      <label><input type="checkbox" disabled={busy} checked={!current.omit} onChange={e=>editPage({omit:!e.target.checked})}/> Include page {current.page}</label>
      {s.pages.length>1&&<div className="pa-actions">
        <button disabled={busy} onClick={()=>edit({pages:s.pages.map(p=>({...p,omit:current.page!==p.page}))})}>Only this page</button>
        {!all&&<button disabled={busy} onClick={()=>edit({pages:s.pages.map(p=>({...p,omit:false}))})}>Include all pages</button>}
      </div>}
      {current.issue&&<p className="pa-warning">{current.issue==="order"?"The layout may affect reading order. You can still analyze this PDF.":
        "This page has no readable text. It will be skipped unless you add text."}</p>}
    </div>}
    <textarea aria-label="Document text" id={id+"-text"} ref={editor} readOnly={busy} spellCheck={false} autoComplete="off" rows={pdf?8:4}
      placeholder="Paste the rules you want to check…" value={current.text}
      onChange={e=>editPage({text:e.target.value,edited:true})}/>
    {pdf&&<>
      {!all&&<p>Review covers {picked.length} of {s.pages.length} pages. Excluded pages may contain exceptions.</p>}
      {empty.length>0&&<p className="pa-warning">{empty.length} unreadable {empty.length===1?"page":"pages"} will be skipped.
        <button onClick={()=>go(empty[0].page-1)}>Go to page {empty[0].page}</button></p>}
    </>}
    </details>}
    <div className="pa-question">
      <label htmlFor={id}>Your question <span>Optional</span></label>
      <textarea id={id} ref={question} rows={2} aria-describedby={id+"-guide"} readOnly={busy}
        onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void analyze();}}}
        value={s.question} autoComplete="off" placeholder="Ask about a rule in your document…"
        onChange={e=>edit({question:e.target.value})}/>
      <div className="reader-guide"><span id={id+"-guide"}>Leave blank to check for contradictions.</span>
        {s.question&&<button className="reader-link" disabled={busy} onClick={()=>setQuestion("")}>Clear</button>}
      </div>
    </div>
    {sample&&<div className="reader-suggestions" role="group" aria-label="Sample questions">
      <span>Try a question</span>
      {sampleQuestions.map(([label,value])=><button key={label} aria-pressed={value===s.question} disabled={busy}
        onClick={()=>setQuestion(value)}>{label}</button>)}
    </div>}
    {warning&&<p className="pa-warning">{warning}</p>}
    <div className="reader-final">
      {sending?<div className="reader-wait">
        <span role="status">Reading the policy and checking possible outcomes…</span>
        <progress aria-label="Analysis in progress"/>
        <button className="reader-link" onClick={()=>{edit({});question.current?.focus();}}>Cancel analysis</button>
      </div>:<div className="reader-notice">
        <p>{saved?"This question is saved in this tab. No additional charge.":"Analyze sends the text and question to an AI service. API charges apply."}</p>
        {saved&&<button className="reader-link" disabled={incomplete||!selectionCheck.success}
          onClick={()=>analyze(true)}>Read again · API charges apply</button>}
      </div>}
      <button className="primary" disabled={incomplete||!selectionCheck.success||!readable.length} onClick={()=>analyze()}>
        {sending?"Analyzing…":"Analyze"}<Icon name="arrow" size={17}/></button>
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
    ...(s.name&&s.pages.some(p=>p.edited&&!p.omit&&p.text.trim())?["Quotes reflect edited text."]:[]),
    ...(pdf&&s.pages.some(p=>p.issue==="order"&&!p.omit&&!p.edited)?["The PDF layout may affect reading order."]:[]),
    ...(uncited.length?["No cited clauses on pages "+uncited.join(", ")+"."]:[]),...assumptions].join(" ");
}
