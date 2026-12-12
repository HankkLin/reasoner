import { useLayoutEffect, useRef } from "react";
import type { Event, Frame, Product } from "../server/membership.ts";
import type { Grant } from "../server/proof.ts";
import { Icon } from "./Controls.tsx";

export function eventTitle(event: Event) {
  if (event.type === "purchase") return "Buy " + event.id;
  if (event.type === "cancel") return "Stop " + event.id + " renewal";
  return event.id + " expires";
}

function status(row: Grant, frame: Frame): keyof typeof labels {
  if (frame.grants.some(g => g.membership === row.membership && g.benefit === row.benefit)) return "active";
  if (frame.active.includes(row.membership) && frame.lost.includes(row.benefit)) return "lost";
  return frame.removed.some(g => g.membership === row.membership && g.benefit === row.benefit) ? "ended" : "pending";
}
const labels = { active: "Active", lost: "Lost", ended: "Ended", pending: "Pending" };

export function GrantDiagram({ frames, products, index, select }: {
  frames: Frame[]; products: Product[]; index: number; select: (i: number) => void
}) {
  const current = frames[index];
  const diagram = useRef<HTMLDivElement>(null);
  const rows = frames.filter(f => f.event.type === "purchase").flatMap(f => {
    const p = products.find(item => item.id === f.event.id)!;
    return p.benefits.map(benefit => {
      const row = { membership: p.id, benefit };
      const state = status(row, current);
      return { ...row, state, highlight: p.id === current.event.id || state === "lost" };
    });
  });

  // Render the active event and highlighted grants in the same commit. Write
  // both paths before paint, without queuing positions from a previous step.
  useLayoutEffect(() => {
    const parent = diagram.current!;
    function position() {
      if (!parent.getClientRects().length) return;
      const event = parent.querySelector<HTMLElement>('[aria-current="step"]')!;
      const grants = parent.querySelectorAll<HTMLElement>("[data-grant]");
      const area = parent.getBoundingClientRect();
      const from = event.getBoundingClientRect();
      const vertical = getComputedStyle(parent).getPropertyValue("--stack").trim() === "1";
      const x = (vertical ? from.left : from.right) - area.left;
      const y = from.top + from.height / 2 - area.top;
      for (const path of parent.querySelectorAll<SVGPathElement>(".connectors [data-to]")) {
        const to = grants[Number(path.dataset.to)].getBoundingClientRect();
        const endX = to.left - area.left;
        const endY = to.top + to.height / 2 - area.top;
        const mid = (x + endX) / 2;
        const d = vertical
          ? "M" + x + "," + y + "H5V" + endY + "H" + endX
          : "M" + x + "," + y + "C" + mid + "," + y + " " + mid + "," + endY + " " + endX + "," + endY;
        path.setAttribute("d", d);
        path.nextElementSibling!.setAttribute("d", d);
      }
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(parent);
    parent.querySelectorAll(".events button, [data-grant]").forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [current]);

  return <div className="diagram" ref={diagram}>
    <div className="events" role="group" aria-label="Purchase history" aria-description="Use arrow keys to move between events, or Home and End to jump.">
      {frames.map(({ event }, i) => <button key={i} aria-current={i === index ? "step" : undefined}
        onKeyDown={e => {
          if (e.altKey || e.metaKey || e.ctrlKey) return;
          const last = frames.length - 1;
          const next = e.key === "Home" ? 0 : e.key === "End" ? last
            : ["ArrowRight","ArrowDown"].includes(e.key) ? Math.min(i+1,last)
            : ["ArrowLeft","ArrowUp"].includes(e.key) ? Math.max(i-1,0) : null;
          if (next === null) return;
          e.preventDefault();
          select(next);
          diagram.current?.querySelectorAll<HTMLButtonElement>(".events button")[next]?.focus();
        }}
        onClick={() => select(i)} className={i < index ? "past" : ""}>
        <span className="step-dot">{i < index ? <Icon name="check" size={16}/> : i + 1}</span>
        <span>{eventTitle(event)}</span>
      </button>)}
    </div>
    <svg className="connectors" width="100%" height="100%" aria-hidden="true">
      {rows.map(({highlight, state},i) => highlight && <g key={index + ":" + i + ":" + state + ":" + current.lost.length} data-state={state}>
        <path data-from={index} data-to={i} />
        <path className="tracer" />
      </g>)}
    </svg>
    <div className="grants" aria-label="Benefits by purchase" role="list">
      {rows.map((row, i) => {
        const {state, highlight} = row;
        return <div role="listitem" key={i} data-grant={row.membership + " → " + row.benefit}
          data-highlight={highlight || undefined} data-state={state}>
          <span className="grant-name">{row.membership} <Icon name="arrow" size={16}/> <strong>{row.benefit}</strong></span>
          <span className="grant-state">{labels[state]}</span>
        </div>;
      })}
    </div>
  </div>;
}
