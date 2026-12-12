import { useLayoutEffect, useRef, useState } from "react";
import type { Membership, MembershipResult } from "../server/membership.ts";
import { post } from "./api.ts";
import { Icon, Mark } from "./Controls.tsx";
import { Replay } from "./Replay.tsx";
import "./replay.css";

const sample: Membership = {
  domain: "membership", confirmed: true,
  facts: { products: [
    { id: "Lifetime", kind: "one-time", benefits: ["Course"] },
    { id: "Pro", kind: "subscription", benefits: ["Course", "Chat"] }
  ] },
  rules: { target: "Pro", expiry: "associated", renewal: "keep-until-expiry", guarantee: "preserve-active" },
  assumptions: ["one-user", "accurate-grants"],
  provenance: { source: "synthetic" }
};

export function MembershipReview({ draft, back }: { draft: string; back: () => void }) {
  const [review, setReview] = useState<{ scenario: Membership; result: MembershipResult }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [!!review]);

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      const result = await post<MembershipResult>("analyze", sample);
      if (result.frames.length) setReview({ scenario: sample, result });
      else setError(result.explanation);
    } catch { setError("Couldn’t reach the local checker. Try again when it’s available."); }
    finally { setBusy(false); }
  }
  return <>
    <div className="stage-heading">
      <div>
        <span className="eyebrow"><span className="number">01</span>Membership access</span>
        <h1 tabIndex={-1} ref={heading}>{review ? "Access replay" : "Confirm the rule"}</h1>
      </div>
      <button className="secondary" onClick={back}><Icon name="back" size={16}/>Edit rule</button>
    </div>
    {review ? <Replay {...review} /> : <section className="workspace confirm">
      <span className="eyebrow">Your proposal</span>
      <div className="quote"><Mark size={18}/>{draft}</div>
      <div className="confirm-grid">
        <div><h2>What happens</h2>
          <p>Cancelling stops renewal. Access continues until Pro expires.</p>
          <p>At expiry, remove every benefit included with Pro. Keep access from independent purchases.</p>
        </div>
        <div><h2>What each purchase grants</h2>
          {sample.facts.products.map(p => <p key={p.id}><strong>{p.id}</strong> → {p.benefits.join(", ")}</p>)}
          <span className="caption">Synthetic purchases for one student. No live account changes.</span>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="details"><span>Confirm both the rule and these benefits.</span>
        <button className="primary" disabled={busy} onClick={confirm}>{busy ? "Checking…" : "Confirm and replay"}<Icon name="arrow"/></button>
      </div>
    </section>}
  </>;
}
