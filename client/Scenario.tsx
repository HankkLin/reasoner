import { useState } from "react";
import { Artwork } from "./Artwork.tsx";
import { Dialog, Icon, Mark } from "./Controls.tsx";
import { examples, ids, type Scenario } from "./examples.ts";
import { MembershipReview } from "./Membership.tsx";
import { Graduation } from "./Graduation.tsx";
import { CaseReview } from "./CaseReview.tsx";

export function Gallery({ choose }: { choose: (id: Scenario) => void }) {
  return <>
    <header className="gallery-header">
      <h1>Explore examples</h1>
      <p className="lead">Choose a question, change a rule and see the result. Each example starts with local data.</p>
    </header>
    <div className="gallery">
      {ids.map(id => <button key={id} onClick={() => choose(id)}>
        <Artwork id={id} />
        <span className="eyebrow">{examples[id].source}</span>
        <strong>{examples[id].name}<Icon name="arrow" /></strong>
        <span>{examples[id].detail}</span>
      </button>)}
    </div>
  </>;
}

export function ScenarioView({ id, draft, edit, reset }: {
  id: Scenario; draft: string; edit: (s: string) => void; reset: () => void
}) {
  const current = examples[id];
  const [show, setShow] = useState(false);
  const [review, setReview] = useState(false);
  if (id === "graduation") return <Graduation/>;
  if (id !== "membership") return <CaseReview id={id}/>;
  if (review) return <MembershipReview draft={draft} back={() => {
    setReview(false);
    requestAnimationFrame(() => document.getElementById("proposed")?.focus());
  }} />;
  return <>
    <div className="topic">
      <span className="eyebrow"><span className="number">0{ids.indexOf(id) + 1}</span>{current.name}</span>
      <span>{current.source} · Local example</span>
    </div>
    <section className="intro">
      <div>
        <h1>{current.title}</h1>
        <p className="lead">{current.intro}</p>
        <button className="hint" onClick={() => setShow(true)}><Mark size={18} />Why this matters</button>
      </div>
      <Artwork id={id} />
    </section>
    <section className="workspace">
      <div className="strip">
        <label htmlFor="proposed">Proposed rule</label>
        <button onClick={reset}><Icon name="reset" size={16}/>Reset</button>
      </div>
      <textarea id="proposed" rows={3} maxLength={1200} value={draft} onChange={e => edit(e.target.value)} />
      <div className="details"><span>Review the interpretation before replaying a purchase.</span>
        <button className="primary" disabled={!draft.trim()} onClick={() => setReview(true)}>Review rule<Icon name="arrow"/></button>
      </div>
    </section>
    {show && <Dialog title="Why this matters" close={() => setShow(false)}>
      <p>{current.note}</p><div className="quote"><Mark size={18}/><span>{current.rule}</span></div>
      <p className="caption">Source · {current.source} example, synthetic data</p>
    </Dialog>}
  </>;
}
