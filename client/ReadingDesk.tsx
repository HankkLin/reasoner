import {useEffect,useRef,useState} from "react";
import type {PolicyCase} from "./policyExamples.ts";
import {emptySource,localDraft,openSource,selectedPages,type Source} from "./policySource.ts";
import {Icon} from "./Controls.tsx";

type Props={source:Source;update:(s:Source)=>void;review:(next:PolicyCase)=>void};

export function ReadingDesk({source:s,update,review}:Props) {
  const [index,go]=useState(0);
  const [error,fail]=useState("");
  const [loading,reading]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  const request=useRef<AbortController|undefined>(undefined);
  useEffect(()=>()=>request.current?.abort(),[]);
  const current=s.pages[index]??s.pages[0],pdf=s.file==="pdf";
  const picked=selectedPages(s),all=picked.length===s.pages.length;
  const empty=picked.filter(p=>!p.text.trim());
  const incomplete=empty.length>0||!picked.length||loading||(pdf&&!s.reviewed)||!!error;
  function edit(patch:Partial<Source>){
    request.current?.abort();
    reading(false);
    fail("");
    update({...s,...patch});
  }
  function editPage(change:Partial<typeof current>){
    edit({pages:s.pages.map(p=>p.page===current.page?{...p,...change}:p),reviewed:false});
  }
  async function read(f:File) {
    request.current?.abort();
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
    <div className="pa-between pa-controls">
      <span>Files stay on your device. Local review opens the rule editor.</span>
      <button className="primary" disabled={incomplete} onClick={local}>Review locally<Icon name="arrow"/></button>
    </div>
    <details><summary>Enter rules without a cloud service</summary>
      <p>Build rules manually or use one line per rule. An arrow means “requires”, &amp; joins conditions and ! means “false”. Match statement names exactly.</p>
      <pre>{"Final -> Notify\nNotify -> Give reason\nConfidential & !Consent -> !Give reason"}</pre>
    </details>
  </section>;
}
