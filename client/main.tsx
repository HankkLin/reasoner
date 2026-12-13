import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Dialog, DialogTrigger, Icon, Mark, PreviewVersion, revision } from "./Controls.tsx";
import { portable } from "./api.ts";
import type { Excerpt } from "./document.ts";
import { Drafts } from "./Drafts.tsx";
import {ReviewTransfer,type Transfer} from "./ReviewTransfer.ts";
import { Feedback } from "./Feedback.tsx";
import { examples, type Scenario } from "./examples.ts";
import { practiceFromHash } from "./practice.ts";
import { Gallery, ScenarioView } from "./Scenario.tsx";
import "./controls.css";
import "./style.css";

declare const __PORTABLE__: boolean;
// The standalone file cannot contact the local Lean server. Erase the
// dynamic import at build time so even its request code stays out.
const Analyze=__PORTABLE__?()=>null:lazy(()=>import("./Analyze.tsx"));
const analysisLink=()=>!portable && /^#analyze(?:\/(?:plan|school|github))?$/.test(location.hash);

function FileInfo() {
  const [open, setOpen] = useState(false);
  return <>
    <DialogTrigger aria-label="Offline copy" data-version={revision}
      className="version" onClick={() => setOpen(true)}>Offline<span className="optional"> copy</span><Icon name="down" size={15}/></DialogTrigger>
    {open && <Dialog title="Offline copy" close={() => setOpen(false)}>
      <div className="readiness">
        <p>Build <code>{revision.slice(0,12)}</code> · This file works in your browser.</p>
        <div className="runtime">
          <strong>Example checks only</strong>
          <p>You can review a policy, try repairs and compare outcomes. A successful replay shows Possible.</p>
          <p>The local server is required for Lean proofs, catalog imports and feedback.</p>
        </div>
        <p>Use sample data. Text and PDF files stay in this tab. Reloading clears your drafts.</p>
        <button className="secondary" onClick={() => {
          const text = document.getElementById("notices")!.textContent;
          const link = document.createElement("a");
          const url = URL.createObjectURL(new Blob([text], {type:"text/plain;charset=utf-8"}));
          link.href = url;
          link.download = "Asterisk-notices.txt";
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
        }}>Save third-party notices</button>
      </div>
    </Dialog>}
  </>;
}

function App() {
  const [analyzing,setAnalyzing]=useState(analysisLink);
  const [visited,setVisited]=useState(analysisLink);
  const [entry,setEntry]=useState<{id:number;source?:Transfer;link:string}>(()=>({id:0,link:location.hash}));
  const [practice,setPractice]=useState(()=>practiceFromHash(window.location.hash));
  const [id, setId] = useState<Scenario>(practice?.domain ?? "membership");
  const [gallery, showGallery] = useState(false);
  const [drafts, setDrafts] = useState<Partial<Record<Scenario, { text:string; excerpt?:Excerpt }>>>(()=>
    practice?.domain==="membership" ? {membership:{text:practice.text}} : {});
  const main = useRef<HTMLElement>(null);
  function analyze(source?:Transfer,link?:string){
    if(source||link)setEntry(prev=>({id:prev.id+1,source,link:link??"#analyze"}));
    setVisited(true);
    setAnalyzing(true);
    showGallery(false);
    history.replaceState(null,"",link??"#analyze");
    main.current?.focus();
    window.scrollTo(0,0);
  }
  useEffect(()=>{
    const open=()=>{ if(analysisLink()) analyze(undefined,location.hash); };
    window.addEventListener("hashchange",open);
    return ()=>window.removeEventListener("hashchange",open);
  },[]);
  function navigate(next?: Scenario) {
    if(analyzing) history.replaceState(null,"",location.pathname+location.search);
    setAnalyzing(false);
    setPractice(undefined);
    if (next) setId(next);
    showGallery(!next);
    main.current?.focus();
    window.scrollTo(0, 0);
  }
  function edit(text:string,excerpt?:Excerpt) {
    setPractice(undefined);
    setDrafts(old => ({ ...old, [id]: {text,excerpt} }));
  }
  return <Drafts>
    <a className="skip" href="#review" tabIndex={0}>{analyzing?"Skip to analysis":"Skip to example"}</a>
    {!analyzing&&<header className="masthead">
      <div className="wrap">
        <div className="brand"><Mark size={29} />Asterisk</div>
        <nav>
          <button onClick={() => navigate(gallery ? id : undefined)}><Icon name={gallery ? "back" : "grid"}/>{gallery ? "Back" : "Examples"}</button>
          {portable ? <FileInfo /> : <>
            <button className="open-analysis" onClick={()=>analyze()} aria-label="Analyze a document">
              Analyze<span className="optional"> a document</span></button>
            <Feedback scenario={gallery ? "gallery" : id} />
            <PreviewVersion />
          </>}
        </nav>
      </div>
    </header>}
    <main className={analyzing?"wrap reader-shell":"wrap"} tabIndex={-1} ref={main} id="review">
      {!portable && visited && <div hidden={!analyzing}>
        <Suspense fallback={<p role="status">Opening document review…</p>}>
          <Analyze key={entry.id} link={entry.link} sourceAtOpen={entry.source}
            consumed={()=>setEntry(prev=>prev.id===entry.id?{...prev,source:undefined}:prev)}/>
        </Suspense>
      </div>}
      {practice===null && <p className="practice-alert" role="status">This practice case is unavailable. The standard membership example is open.</p>}
      {gallery && <Gallery choose={navigate} editedRule={!!drafts.membership &&
        (!!drafts.membership.excerpt || drafts.membership.text!==examples.membership.rule)} />}
      <div hidden={gallery || analyzing}>
        <ReviewTransfer.Provider value={portable?null:{visited,open:analyze}}>
          <ScenarioView key={id} id={id} practice={practice ?? undefined} draft={drafts[id]?.text ?? examples[id].rule} excerpt={drafts[id]?.excerpt}
            edit={edit} reset={() => edit(examples[id].rule)} />
        </ReviewTransfer.Provider>
      </div>
    </main>
    {!portable&&analyzing?<footer className="wrap reader-footer">
      <button onClick={()=>navigate()}><Icon name="grid"/>Examples</button>
      <PreviewVersion/>
    </footer>:<footer className="wrap foot"><Mark size={15}/>Find the hidden condition that changes a decision.</footer>}
  </Drafts>;
}
// Publish the skip link and navigation before the browser's first Tab.
// Subsequent renders use React's normal scheduling.
const root = createRoot(document.getElementById("root")!);
flushSync(() => root.render(<App />));
