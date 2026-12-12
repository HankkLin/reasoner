import {useEffect,useRef,useState} from "react";
import type {PolicyCase} from "./policyExamples.ts";
import {emptySource,localDraft,openSource,selectedPages,type Source} from "./policySource.ts";
import {Dialog,DialogTrigger,Icon} from "./Controls.tsx";
import {modelName,selection,readProposal} from "../server/shared/translation.ts";

type Props={source:Source;update:(s:Source)=>void;review:(next:PolicyCase)=>void;transferredFile?:File};

export function ReadingDesk({source:s,update,review,transferredFile}:Props) {
  const [index,go]=useState(0);
  const [error,fail]=useState("");
  const [loading,reading]=useState(false);
  const [sending,send]=useState(false);
  const [consent,show]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  const request=useRef<AbortController|undefined>(undefined);
  useEffect(()=>{
    if(transferredFile)void read(transferredFile);
    return ()=>request.current?.abort();
  },[]);
  const current=s.pages[index]??s.pages[0],pdf=s.file==="pdf";
  const picked=selectedPages(s),all=picked.length===s.pages.length;
  const empty=picked.filter(p=>!p.text.trim());
  const incomplete=empty.length>0||!picked.length||loading||sending||(pdf&&!s.reviewed)||!!error;
  const selectionCheck=selection.safeParse({pages:picked,question:s.question});
  const warning=!selectionCheck.success&&picked.length&&!empty.length ? s.question.trim().length>800?
    "Use a shorter question (up to 800 characters).":"Choose a smaller section for OpenAI. Each request can include about 48 KB of text." : "";
  function edit(patch:Partial<Source>){
    request.current?.abort();
    reading(false);
    send(false);
    show(false);
    fail("");
    update({...s,...patch});
  }
  function editPage(change:Partial<typeof current>){
    edit({pages:s.pages.map(p=>p.page===current.page?{...p,...change}:p),reviewed:false});
  }
  async function read(f:File) {
    request.current?.abort();
    send(false);
    const controller=new AbortController();
    request.current=controller;
    reading(true);fail("");
    try {
      const next=await openSource(f,controller.signal);
      if(controller.signal.aborted)return;
      update({...next,question:s.question,reviewed:false});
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
  async function translate(){
    if(incomplete||!selectionCheck.success||!consent)return;
    show(false);send(true);fail("");
    const controller=new AbortController();
    request.current=controller;
    const selected=selectionCheck.data;
    try{
      const response=await fetch("./api/translate",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...selected,consent:"send-selected-text"}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(82000)])});
      const result=await response.json();
      if(controller.signal.aborted)return;
      if(!response.ok) {
        fail(typeof result.error==="string"?result.error:"Translation unavailable. Try local review.");
        return;
      }
      if(result.model!==modelName)throw Error();
      const {model,assumptions,uncited}=readProposal(selected,result.proposal);
      const pagesOmitted=s.pages.length-selected.pages.length;
      const edited=s.pages.filter(p=>p.edited&&!p.omit).length;
      const note=[...assumptions,
        ...(pagesOmitted?[pagesOmitted+" pages excluded from this check."]:[]),
        ...(edited&&pdf?["Quotes reflect your corrected text."]:[]),
        ...(uncited.length?["No clauses cited on pages "+uncited.join(", ")+". Check these for exceptions."]:[]),
        ...(!model.ask&&selected.question?["This reading starts a conflict scan. If you meant a specific question, choose a claim under Edit rules."]:[])
      ].join(" ");
      review({title:"Your document",origin:"OpenAI",question:selected.question,model,pages:selected.pages,note});
    }catch{
      if(!controller.signal.aborted)fail("No usable translation was returned. Check the selected pages or enter the rules locally.");
    }finally{if(!controller.signal.aborted)send(false);}
  }
  return <section className="pa-panel pa-desk" aria-label="Document reader">
    <div className="pa-between">
      <h2>Your document</h2>
      <input className="visually-hidden" tabIndex={-1} ref={input} aria-label="Open policy file" type="file" accept=".txt,.md,.pdf"
        onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void read(f);}}/>
      <div className="pa-actions">
        {(pdf||current.text||loading)&&<button onClick={()=>{go(0);edit(emptySource());}}>Clear</button>}
        <button className="secondary" onClick={()=>input.current?.click()}>Open a file</button>
      </div>
    </div>
    {loading&&<p role="status">Reading locally…</p>}
    {sending&&<div role="status" className="pa-warning">OpenAI is preparing rules. Lean will run after your review.
      <button onClick={()=>edit({})}>Stop waiting</button></div>}
    {error&&<div role="alert" className="pa-warning">{error}
      <button onClick={()=>fail("")}>Dismiss</button></div>}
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
        <button onClick={()=>edit({pages:s.pages.map(p=>({...p,omit:current.page!==p.page})),reviewed:false})}>Only this page</button>
        {!all&&<button onClick={()=>edit({pages:s.pages.map(p=>({...p,omit:false})),reviewed:false})}>Include all pages</button>}
      </div>}
      {current.issue&&<p className="pa-warning">{current.issue==="order"?"Check reading order. Compare this text with the PDF and move conditions beside their rules.":
        "No readable text on this page. Paste its contents below or exclude the page explicitly."}</p>}
    </div>}
    <textarea aria-label="Document text" spellCheck={false} autoComplete="off" rows={pdf?8:5}
      placeholder="Paste your policy here or open a PDF, TXT or Markdown file." value={current.text}
      onChange={e=>editPage({text:e.target.value,edited:true})}/>
    {pdf&&<>
      {!all&&<p>Review covers {picked.length} of {s.pages.length} pages. Excluded pages may contain exceptions.</p>}
      {empty.length>0&&<p className="pa-warning">Text needed on {empty.length} {empty.length===1?"page":"pages"}.
        <button onClick={()=>go(empty[0].page-1)}>Go to page {empty[0].page}</button></p>}
      <label><input type="checkbox" checked={s.reviewed} onChange={e=>edit({reviewed:e.target.checked})}/>
        I checked the reading order and conditions on all included pages.</label>
    </>}
    <label className="pa-question">Your question <span>Optional · leave blank to scan for conflicts</span>
      <input type="text" value={s.question} autoComplete="off" placeholder="Will I keep this benefit if my plan changes?"
        onChange={e=>edit({question:e.target.value})}/></label>
    {warning&&<p className="pa-warning">{warning}</p>}
    <div className="pa-between pa-controls">
      <span>Review what leaves this device before sending.</span>
      <div className="pa-actions">
        <button className="secondary" disabled={incomplete} onClick={local}>Review locally</button>
        <DialogTrigger className="primary" disabled={incomplete||!selectionCheck.success} onClick={()=>show(true)}>Review with OpenAI<Icon name="arrow"/></DialogTrigger>
      </div>
    </div>
    {consent&&selectionCheck.success&&<Dialog title="Review before sending" close={()=>show(false)}>
      <div className="pa-consent">
        <p>One paid API request sends the text below and your question to OpenAI ({modelName}) to propose rules.
          The file and filename stay here. Lean checks your confirmed rules locally.</p>
        <p><strong>{picked.length} of {s.pages.length} pages</strong> · {picked.reduce((n,p)=>n+p.text.length,0).toLocaleString()} characters</p>
        {s.question&&<p>{s.question}</p>}
        <div tabIndex={0} className="pa-source">{picked.map(p=><div key={p.page}><b>Page {p.page}</b><p>{p.text}</p></div>)}</div>
        <p>Send only material you are allowed to share. API storage is disabled for this request. OpenAI’s data retention rules still apply.</p>
        <div className="pa-between"><button onClick={()=>show(false)}>Cancel</button>
          <button className="primary" onClick={translate}>Send to OpenAI<Icon name="arrow"/></button></div>
      </div>
    </Dialog>}
    <details><summary>Enter rules without a cloud service</summary>
      <p>Build rules manually or use one line per rule. An arrow means “requires”, &amp; joins conditions and ! means “false”. Match statement names exactly.</p>
      <pre>{"Final -> Notify\nNotify -> Give reason\nConfidential & !Consent -> !Give reason"}</pre>
    </details>
  </section>;
}
