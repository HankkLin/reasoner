import {useLayoutEffect, useRef, useState} from "react";
import type {Clause, PolicyModel} from "../server/shared/policy.ts";
import {Icon, Mark} from "./Controls.tsx";
import {SourceLink} from "./ExploreDocument.tsx";
import "./source-passages.css";

type Props = {
  model: PolicyModel;
  pages?: {page: number; text: string}[];
  cited: number[];
  name?: string;
  note?: string;
};

// Only show adjacent words when the quote has an unambiguous location.
// Retain the original quotation even when the surrounding extract is short.
function context(text: string, quote: string) {
  const at = text.indexOf(quote);
  if (at < 0 || text.indexOf(quote, at + 1) !== -1) return {};
  const end = at + quote.length;
  const budget = Math.max(130, 450 - quote.length);
  const half = Math.floor(budget / 2);
  const start = Math.max(0, at - Math.min(270, budget - Math.min(half, text.length - end)));
  const stop = end + Math.min(270, budget - Math.min(half, at));
  let before = text.slice(start, at);
  let after = text.slice(end, stop);
  if (start > 0) before = "… " + before.replace(/^\S*\s+/u, "");
  if (text.length > stop) after = after.replace(/\s+\S*$/u, "") + " …";
  const paragraphs = (s: string) => s.trim().split(/\n\s*\n/).filter(Boolean);
  return {before: paragraphs(before), after: paragraphs(after)};
}

export function SourcePassages({model, pages, cited, name, note}: Props) {
  const disclosure = useRef<HTMLDetailsElement>(null);
  const [index, setIndex] = useState(0);
  const passages = new Map<string, Clause>();
  for (const id of cited.length ? cited : model.rules.map((_, i) => i + 1)) {
    const rule = model.rules[id - 1];
    if (rule) passages.set(rule.page + "\n" + rule.quote, rule);
  }
  const sources = [...passages.values()];
  const current = Math.min(index, sources.length - 1);
  const active = sources[current];
  const covered = new Set(model.rules.map(r => r.page)).size;
  const total = pages?.length ?? covered;
  const multiple = sources.length > 1;

  useLayoutEffect(() => {
    const narrow = window.matchMedia("(max-width: 760px)");
    const update = () => {
      const el = disclosure.current;
      if (!el) return;
      el.open = !narrow.matches || !!el.querySelector("dialog[open]");
    };
    update();
    narrow.addEventListener("change", update);
    return () => narrow.removeEventListener("change", update);
  }, []);

  if (!active) return null;
  const text = pages?.find(p => p.page === active.page)?.text ?? "";
  const {before, after} = context(text, active.quote);
  const title = multiple ? "Supporting passages" : "Supporting passage";
  return <section className="pa-citations" aria-label={title}>
    <details data-source-passages="" ref={disclosure}>
      <summary>
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.7" strokeLinejoin="round">
          <path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/>
        </svg>
        {title}<small>{multiple ? sources.length : "Page " + active.page}</small>
      </summary>
      <div className="pa-pages">
        <div className="pa-sheet">
          <div className="pa-imprint" dir="auto">{name || "Pasted text"}</div>
          <h2>Supporting passage</h2>
          <div className="pa-excerpt">
            {before?.map((p, i) => <p key={i} dir="auto">{p}</p>)}
            {sources.map((r, i) => <blockquote key={i} hidden={current !== i} dir="auto">
              <Mark size={14}/><mark>{r.quote}</mark>
            </blockquote>)}
            {after?.map((p, i) => <p key={i} dir="auto">{p}</p>)}
          </div>
          <div className="pa-folio" aria-live="polite" aria-atomic="true">
            <span>{multiple ? "Passage " + (current + 1) + " of " + sources.length : "Excerpt"}</span>
            <span>Page {active.page}</span>
          </div>
        </div>
        <div className="pa-turn">
          {multiple && <button type="button" aria-label="Previous passage"
            onClick={() => setIndex((current + sources.length - 1) % sources.length)}><Icon name="back"/></button>}
          <SourceLink rule={active} pages={pages}/>
          {multiple && <button type="button" aria-label="Next passage"
            onClick={() => setIndex((current + 1) % sources.length)}><Icon name="next"/></button>}
        </div>
        <details className="pa-coverage">
          <summary>Scope and assumptions</summary>
          <p>{model.rules.length} {model.rules.length === 1 ? "rule" : "rules"} checked · {covered} of {total} {total === 1 ? "page" : "pages"} cited</p>
          {note && <p>{note}</p>}
        </details>
      </div>
    </details>
  </section>;
}
