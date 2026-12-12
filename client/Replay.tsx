import { useLayoutEffect, useRef, useState } from "react";
import type { Membership, MembershipResult } from "../server/membership.ts";
import type { Excerpt } from "./document.ts";
import { matchesRepair } from "./receipts.ts";
import { post } from "./api.ts";
import { Dialog, Icon, Mark } from "./Controls.tsx";
import { CombinationReview } from "./CombinationReview.tsx";
import { Comparison } from "./Comparison.tsx";
import { sameHistory } from "./comparison.ts";
import { eventTitle, GrantDiagram } from "./GrantDiagram.tsx";

type Review = { scenario: Membership; result: MembershipResult };
export function Replay(initial: Review & {excerpt?:Excerpt;focus:string;changes:string[]}) {
  const [review, setReview] = useState<Review>(initial);
  const [index, select] = useState(0);
  const [focus,follow]=useState(initial.focus);
  const picker=useRef<HTMLSelectElement>(null);
  const [modal, setModal] = useState<"proof" | "evidence" | "compare" | "more" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const moveFocus = useRef(false);
  const primary = useRef<HTMLButtonElement>(null);
  const evidence = useRef<HTMLButtonElement>(null);
  const { scenario, result } = review;
  const { frames, verdict, proof } = result;
  const frame = frames[index];
  const event = frame.event;
  const product = scenario.facts.products.find(p => p.id === event.id)!;
  const final = index === frames.length - 1;
  const changed = scenario.rules.expiry !== initial.scenario.rules.expiry;
  const fixed = scenario.rules.expiry !== "associated";
  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (primary.current ?? evidence.current)?.focus();
  }, [index]);
  const list = new Intl.ListFormat("en");
  const overlap = product.benefits.filter(benefit => frame.grants.filter(g => g.benefit === benefit).length > 1);
  const summary = event.type === "purchase" ? product.id + " unlocks " + list.format(product.benefits) + "." +
    (overlap.length ? " Two purchases now support " + list.format(overlap) + "." : "")
    : event.type === "cancel" ? "Renewal stops. All benefits stay active through the paid period."
    : result.explanation;
  const lostTitle = frame.lost.join(", ").length > 36
    ? (frame.lost.length === 1 ? "One benefit disappears" : frame.lost.length + " benefits disappear")
    : frame.lost.join(", ") + " access disappears";
  const title = !final ? eventTitle(event) : frame.lost.length ? lostTitle
    : frame.grants.length ? "Independent access stays active" : "The subscription ends";
  // Inspect the last frame without changing the confirmed proposal, proof
  // or grant graph. Only benefits actually granted in this history appear.
  const names=final ? [...new Set(frames[index-1].grants.map(g=>g.benefit))] : [];
  const other=focus!==initial.focus;
  const survivors=frame.grants.filter(g=>g.benefit===focus).map(g=>g.membership);
  const focusOutcome=frame.lost.includes(focus) ? "lost" : survivors.length ? "kept" : "ended";
  const access=/^access to /i.test(focus) ? focus : "Access to "+focus;
  const answer=final && focus && (focusOutcome==="lost"
    ? access+" is lost despite an active purchase."
    : survivors.length
      ? access+" stays active. "+list.format(survivors)+" still grants it."
      : access+" ends with "+event.id+". No other active purchase grants it.");
  async function changePolicy() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const updated = await post<Review>("repair", { scenario, change: fixed ? "revoke-all" : "preserve" });
      if (!matchesRepair(scenario,updated) || !sameHistory(result,updated.result)) {
        throw Error("History changed");
      }
      setReview(updated);
    } catch {
      setError("Couldn’t compare this rule. The previous replay is still here.");
    } finally { setBusy(false); }
  }

  return <section className="workspace replay">
    <div className="strip">
      <span className="eyebrow">Step {index + 1} of {frames.length}</span>
      <span className="caption">{fixed ? "Remove only the expired purchase" : "Remove every associated benefit"}</span>
    </div>
    <GrantDiagram frames={frames} products={scenario.facts.products} index={index} select={select} />
    <section className={"outcome " + (final ? verdict : "")} aria-live="polite">
      <div>
        <div className="outcome-title">{final && <span data-verdict>{verdict}</span>}<h2>{title}</h2></div>
        <p data-summary>{summary}</p>
        {final && <div className="benefit-view">
          <label>Follow
            <select aria-label="Follow a benefit" ref={picker} value={focus}
              disabled={busy} onChange={event=>follow(event.target.value)}>
              <option value="">All benefits</option>
              {names.map(name=><option key={name}>{name}</option>)}
            </select>
          </label>
          {other && <button className="reset-focus" disabled={busy} onClick={()=>{
            follow(initial.focus);
            picker.current?.focus();
          }}>Reset view</button>}
          {answer && <div data-focus-answer={focusOutcome}>{answer}</div>}
        </div>}
      </div>
      <button className="hint" aria-haspopup="dialog" disabled={busy} ref={evidence} onClick={() => setModal("evidence")}><Mark size={18}/>See evidence</button>
    </section>
    {error && <p role="alert">{error}</p>}
    <div className="playback">
      <button aria-label="Previous step" title="Previous step" onClick={e => {
        moveFocus.current = e.detail === 0 && index === 1;
        select(index - 1);
      }} disabled={!index}>
        <Icon name="back"/><span className="prior">Previous step</span></button>
      {!final ? <button className="primary" ref={primary} onClick={e => {
        moveFocus.current = e.detail === 0;
        select(index + 1);
      }}>Next step<Icon name="next"/></button>
        : <div className="actions">
          {changed && <button className="secondary compare-toggle" aria-haspopup="dialog" disabled={busy} onClick={()=>setModal("compare")}>Compare rules</button>}
          {!changed && verdict!=="Conflict" && <button className="secondary" aria-haspopup="dialog" disabled={busy}
            onClick={()=>setModal("more")}>Try more purchases</button>}
          {proof && <button className="secondary" aria-haspopup="dialog" disabled={busy} onClick={() => setModal("proof")}>View proof</button>}
          {(changed || verdict === "Conflict") && <button ref={primary} className="primary" aria-disabled={busy} onClick={changePolicy}>
            {busy ? "Checking…" : changed ? "Undo repair" : "Repair rule"}<Icon name={changed ? "reset" : "arrow"}/>
          </button>}
        </div>}
    </div>
    <p className="caption scope">{!final ? "Synthetic purchases · Select an event, then use the arrow keys to step through the history." :
      verdict === "Conflict" ? "Repair changes one action. Remove only the grants from " + event.id + ", then check the same purchases again." :
      proof ? "Lean checked the removal operation for one user. Billing and account data are outside the proof." : result.evidence}</p>
    {modal === "compare" && <Comparison scenario={initial.scenario} original={initial.result} repaired={result} close={()=>setModal(null)}/>}
    {modal === "more" && <Dialog title="Try more purchases" close={()=>setModal(null)}>
      <div className="comparison"><CombinationReview scenario={scenario} standalone back={()=>setModal(null)}/></div>
    </Dialog>}
    {(modal === "proof" || modal === "evidence") && <Dialog title={modal === "proof" ? "What Lean proved" : "Why access changed"} close={() => setModal(null)}>
      {modal === "proof" && proof ? <>
        <p>{result.evidence}</p>
        <div className="proof-receipt">
          <strong>Another purchase can keep access</strong>
          <code>{proof.properties[0]}</code>
          <strong>Repeating the removal is harmless</strong>
          <code>{proof.properties[1]}</code>
        </div>
        <p>Policy <code>{proof.policy}</code> · Source <code>{proof.source.slice(0, 12)}</code></p>
      </> : <>
        <p><strong>{eventTitle(event)}</strong></p><p>{summary}</p>
        <div className="quote"><Mark size={18}/>{event.type === "purchase" ? "Each purchase creates a separate grant for every benefit it includes."
          : event.type === "cancel" ? "Disabling renewal does not end paid access."
          : fixed ? "Remove only grants belonging to the expired membership."
          : "The proposed rule removes every benefit associated with the expired membership, regardless of who else grants it."}</div>
        <p><strong>Still active</strong> · {frame.active.join(", ") || "None"}</p>
        <p><strong>Grants removed</strong> · {frame.removed.map(g => g.membership + " → " + g.benefit).join(", ") || "None"}</p>
        {final && other && <p><strong>Original focus</strong> · {initial.focus || "All benefits"}. The verdict still covers all benefits.</p>}
        {answer && <p><strong>Benefit check</strong> · {answer}</p>}
        {initial.changes.length>0 && <p><strong>Changed in review</strong> · {initial.changes.join(" ")}</p>}
        {initial.excerpt && <p className="caption">{initial.excerpt.lines} · {initial.excerpt.addedList
          ? "Added by you · "+initial.excerpt.addedList
          : initial.excerpt.withQuestion
          ? "This replay uses your question, the selected text and the confirmed mappings."
          : "Only the selected text and confirmed mappings were considered."}</p>}
        <p className="caption">Local replay · {scenario.provenance.source} benefit mapping</p>
        {scenario.provenance.imports?.map(i => <p className="caption" key={i.purchase}>
          {i.purchase} · {i.source} read on {new Date(i.asOf).toLocaleString()}</p>)}
      </>}
    </Dialog>}
  </section>;
}
