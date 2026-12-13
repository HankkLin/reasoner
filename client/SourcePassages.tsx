import {useId, useLayoutEffect, useRef, useState} from "react";
import type {Clause, PolicyModel} from "../server/shared/policy.ts";
import {DialogTrigger, Icon, Mark} from "./Controls.tsx";
import {SourceDialog, SourceLink} from "./ExploreDocument.tsx";
import "./source-passages.css";

type Pages = {page: number; text: string}[];
type Props = {
  model: PolicyModel;
  pages?: Pages;
  selection: PassageSelection;
  name?: string;
  note?: string;
};

const passageKey = (rule: Clause) => rule.page + "\n" + rule.quote;
const mobile = "(max-width: 760px)";

export function usePassageSelection(model: PolicyModel, cited: number[]) {
  const panelId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const [narrow, setNarrow] = useState(() => window.matchMedia(mobile).matches);
  useLayoutEffect(() => {
    const media = window.matchMedia(mobile);
    const update = () => setNarrow(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  // Two deductions may share a quotation. Keep the reader's initial passage
  // order, adding any extra evidence only when a deduction is selected.
  const [selected, setSelected] = useState("");
  const [extra, setExtra] = useState<Clause[]>([]);
  const passages = new Map<string, Clause>();
  for (const id of cited.length ? cited : model.rules.map((_, i) => i + 1)) {
    const rule = model.rules[id - 1];
    if (rule) passages.set(passageKey(rule), rule);
  }
  for (const rule of extra) passages.set(passageKey(rule), rule);
  function select(rule: Clause) {
    const key = passageKey(rule);
    if (!passages.has(key)) setExtra([...extra, rule]);
    setSelected(key);
  }
  const sources = [...passages.values()];
  const current = Math.max(0, [...passages.keys()].indexOf(selected));
  return {model, panelId, panelRef, narrow, sources, current, select};
}
export type PassageSelection = ReturnType<typeof usePassageSelection>;

export function StepCitation({id, selection, pages, panel}: {
  id: number; selection: PassageSelection; pages?: Pages; panel: boolean;
}) {
  const [show, setShow] = useState(false);
  const rule = selection.model.rules[id - 1];
  if (!rule) return null;
  const page = "Page " + rule.page;
  const number = rule.quote.match(/^\s*(?:§\s*|section\s+)((?:[a-z]\.)?\d+(?:\.\d+)*(?:\([a-z0-9]+\))*)/iu)?.[1];
  const section = number && "§" + number;
  const dialog = !panel || selection.narrow;
  const Trigger = dialog ? DialogTrigger : "button";
  function choose() {
    if (panel) selection.select(rule);
    if (dialog) setShow(true);
    else requestAnimationFrame(() => {
      // On short displays the whole document panel may not fit alongside the chain.
      selection.panelRef.current?.querySelector("blockquote:not([hidden]) mark")?.scrollIntoView({block:"nearest"});
    });
  }
  return <>
    <Trigger type="button" className="step-citation" data-step-citation={id} onClick={choose} title={rule.quote}
      aria-controls={dialog ? undefined : selection.panelId}
      aria-label={"View source · " + (section ? section + " · " : "") + page}>
      {section || page}<Icon name="arrow" size={14}/>
    </Trigger>
    {show && <SourceDialog rule={rule} pages={pages} close={() => setShow(false)}/>}
  </>;
}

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

export function SourcePassages({model, pages, selection, name, note}: Props) {
  const disclosure = useRef<HTMLDetailsElement>(null);
  const {sources, current, select, panelId, panelRef, narrow} = selection;
  const active = sources[current];
  const covered = new Set(model.rules.map(r => r.page)).size;
  const total = pages?.length ?? covered;
  const multiple = sources.length > 1;

  useLayoutEffect(() => {
    const el = disclosure.current;
    const panel = panelRef.current;
    if (!el || !panel) return;
    el.open = !narrow || !!el.querySelector("dialog[open]");
    const update = () => panel.toggleAttribute("data-sticky", !narrow && panel.offsetHeight + 40 <= window.innerHeight);
    const observer = new ResizeObserver(update);
    observer.observe(panel);
    update();
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [narrow, panelRef]);

  if (!active) return null;
  const text = pages?.find(p => p.page === active.page)?.text ?? "";
  const {before, after} = context(text, active.quote);
  const title = multiple ? "Supporting passages" : "Supporting passage";
  return <section className="pa-citations" aria-label={title} ref={panelRef} id={panelId}>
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
            onClick={() => select(sources[(current + sources.length - 1) % sources.length])}><Icon name="back"/></button>}
          <SourceLink rule={active} pages={pages}/>
          {multiple && <button type="button" aria-label="Next passage"
            onClick={() => select(sources[(current + 1) % sources.length])}><Icon name="next"/></button>}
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
