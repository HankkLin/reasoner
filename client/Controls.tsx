import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { matchesReadiness } from "./receipts.ts";
import { proofSource } from "../server/shared/entitlements.ts";

declare const __REVISION__: string;
export const revision = __REVISION__;

const glyphs = {
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5M12 7.5v.4",
  steps: "M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1",
  sliders: "M4 7h4m4 0h8M4 17h8m4 0h4M8 5h4v4H8zM12 15h4v4h-4z",
  code: "M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  message: "M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-5 4v-4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM7 9h10M7 12h7",
  close: "M5 5l14 14M19 5 5 19",
  down: "m6 9 6 6 6-6",
  arrow: "M3 12h17m-7-7 7 7-7 7",
  reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  back: "m15 5-7 7 7 7",
  next: "m9 5 7 7-7 7",
  check: "m4 12 5 5L20 6"
};

export function Icon({ name, size = 18 }: { name: keyof typeof glyphs; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d={glyphs[name]} />
  </svg>;
}

export function Mark({ size = 22 }: { size?: number }) {
  return <svg className="mark" aria-hidden="true" width={size} height={size} viewBox="0 0 32 32">
    <path d="M16 0v32M0 16h32M4.7 4.7l22.6 22.6M4.7 27.3 27.3 4.7" stroke="currentColor" strokeWidth="5.5" />
  </svg>;
}

// WebKit doesn't focus buttons on pointer activation. Make the opener
// explicit so Escape and Close can hand keyboard navigation back to it.
export function DialogTrigger({onClick,...props}:ComponentProps<"button">) {
  return <button {...props} aria-haspopup="dialog" onClick={event=>{
    event.currentTarget.focus({preventScroll:true});
    onClick?.(event);
  }}/>;
}

// WebKit may move the focus ring before scrolling a nested list. Keep the
// whole field visible within the list and below the sticky dialog heading.
function revealKeyboardFocus(dialog:HTMLDialogElement) {
  requestAnimationFrame(()=>{
    const field=document.activeElement;
    if(!dialog.open || !(field instanceof HTMLElement) || !dialog.contains(field) || field.closest("header")) return;
    const reveal=(parent:HTMLElement,header?:HTMLElement|null)=>{
      const view=parent.getBoundingClientRect();
      const box=field.getBoundingClientRect();
      const top=Math.max(view.top,header?.getBoundingClientRect().bottom??view.top)+8;
      if(box.top<top) parent.scrollTop+=box.top-top;
      else if(box.bottom>view.bottom-8) parent.scrollTop+=box.bottom-view.bottom+8;
    };
    for(let parent=field.parentElement;parent && parent!==dialog;parent=parent.parentElement) {
      if(parent.scrollHeight>parent.clientHeight && /^(auto|scroll)$/.test(getComputedStyle(parent).overflowY))
        reveal(parent);
    }
    reveal(dialog,dialog.querySelector("header"));
  });
}

export function Dialog({ title, children, close, back }: { title: string; children: ReactNode; close: () => void; back?: boolean }) {
  const modal = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = modal.current!;
    const trigger = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={modal} aria-labelledby={id} onCancel={close}
    onKeyDown={event=>{if(event.key==="Tab") revealKeyboardFocus(event.currentTarget)}}
    onClick={event=>{if(event.target===modal.current) close()}}>
    <div className="modal-body">
      <header>
        {back&&<button className="reader-back" onClick={close}><Icon name="arrow"/>Back</button>}
        <h2 id={id}>{title}</h2>
        {!back&&<button aria-label="Close" className="icon" onClick={close}><Icon name="close" /></button>}
      </header>
      {children}
    </div>
  </dialog>;
}

async function localInfo(path: "./api/health" | "./api/verification" | "/versions", signal?: AbortSignal) {
  try {
    const timeout = AbortSignal.timeout(3200);
    const response = await fetch(path, {
      cache: "no-store", signal: signal ? AbortSignal.any([signal, timeout]) : timeout
    });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    return data && typeof data === "object" ? data as Record<string, unknown> : null;
  } catch { return null; }
}

function connection(health: Awaited<ReturnType<typeof localInfo>>) {
  if (health?.ok !== true) return "Offline";
  return health.version === revision ? "Connected" : "Version mismatch";
}

const dev = revision.startsWith("dev-");

export function PreviewVersion() {
  const [status, setStatus] = useState("Connecting");
  const [show, setShow] = useState(false);
  const [report, setReport] = useState<{ proof: boolean; current?: string }>();
  const pending = useRef<AbortController | undefined>(undefined);
  useEffect(() => {
    const initial = new AbortController();
    localInfo("./api/health", initial.signal).then(data => {
      if (!initial.signal.aborted) setStatus(old => old === "Connecting" ? connection(data) : old);
    });
    return () => { initial.abort(); pending.current?.abort(); };
  }, []);

  async function inspect() {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    const { signal } = request;
    setShow(true);
    setReport(undefined);
    const [health, proof, defaults] = await Promise.all([
      localInfo("./api/health", signal),
      localInfo("./api/verification", signal),
      dev ? null : localInfo("/versions", signal)
    ]);
    if (signal.aborted) return;
    const state = connection(health);
    const id = defaults?.current;
    setStatus(state);
    setReport({
      proof: state === "Connected" && matchesReadiness(revision, proof),
      current: typeof id === "string" && /^[a-z\d][a-z\d-]{0,63}$/.test(id) ? id : undefined
    });
  }

  const current = report?.current;
  const canSwitch = current && current !== revision;
  return <>
    <DialogTrigger data-version={revision} title="Preview version" onClick={inspect} className="version">
      <span className="visually-hidden">Preview version </span>
      <span className={status === "Connected" ? "dot online" : "dot"} />
      <span className="connection">{status} </span>
      <code>{revision.slice(0, 7)}</code><Icon name="down" size={15} />
    </DialogTrigger>
    {show && <Dialog title="Preview version" close={() => { pending.current?.abort(); setShow(false); }}>
      <div className="readiness" role="status" aria-live="polite">
        <p>This tab · <code>{revision.slice(0, 12)}</code> · {report ? status : "Checking…"}</p>
        {!report ? <p>Checking the local server and Lean…</p> : <>
          <div className="runtime">
            {report.proof ? <>
              <strong><Icon name="check" />Lean check ready</strong>
              <p>For one user, removing a membership keeps benefits granted by another. Repeating the removal changes nothing.</p>
              <small>Source <code>{proofSource.slice(0, 12)}</code> · Run a repair to check your example.</small>
            </> : <>
              <strong>Proof unavailable</strong>
              <p>{status === "Connected" ? "We couldn’t confirm that the matching Lean program is ready. A replay alone covers one example."
                : "Check the local server and recheck this tab before running a review."}</p>
            </>}
          </div>
          {dev ? <p>This is a development build.</p>
            : !current ? <p>Couldn’t check the default preview. This tab keeps its version.</p>
            : !canSwitch ? <p>This is the default preview. This tab stays on this version until you switch.</p>
            : <p>The default preview is <code>{current.slice(0, 12)}</code>. Switching resets edits in this tab. Other tabs stay on their current version.</p>}
        </>}
      </div>
      <div className="check-actions">
        <button className="secondary" aria-disabled={!report} onClick={() => { if (report) void inspect(); }}><Icon name="reset" />Recheck</button>
        {canSwitch && <a className="primary" href={"/v/" + current + "/"}>Use default preview</a>}
      </div>
    </Dialog>}
  </>;
}

export function Interrupted({error, retry}: {error: string; retry: () => void}) {
  return <section className="workspace interrupted" role="alert">
    <h2>Check interrupted</h2>
    <p>{error}</p>
    <button className="secondary" onClick={retry}><Icon name="reset"/>Try again</button>
  </section>;
}
