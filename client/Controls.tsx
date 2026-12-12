import { useEffect, useId, useRef, useState, type ReactNode } from "react";

declare const __REVISION__: string;
export const revision = __REVISION__;

const glyphs = {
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

export function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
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
  return <dialog ref={modal} aria-labelledby={id} onCancel={close} onClick={event => {
    if (event.target === modal.current) close();
  }}>
    <div className="modal-body">
      <header><h2 id={id}>{title}</h2><button aria-label="Close" className="icon" onClick={close}><Icon name="close" /></button></header>
      {children}
    </div>
  </dialog>;
}

export function PreviewVersion() {
  const [status, setStatus] = useState("Connecting");
  const [show, setShow] = useState(false);
  const [current, setCurrent] = useState<string>();
  useEffect(() => {
    fetch("./api/health").then(res => res.json()).then(data => {
      setStatus(data.ok && data.version === revision ? "Connected" : "Version mismatch");
    }).catch(() => setStatus("Offline"));
  }, []);
  function inspect() {
    setShow(true);
    setCurrent(undefined);
    if (revision.startsWith("dev-")) return;
    fetch("/versions").then(r => r.json()).then(state => setCurrent(state.current))
      .catch(() => setCurrent("unavailable"));
  }
  return <>
    <button data-version={revision} aria-haspopup="dialog" title="Preview version" onClick={inspect} className="version">
      <span className="visually-hidden">Preview version </span>
      <span className={status === "Connected" ? "dot online" : "dot"} />
      <span className="connection">{status} </span>
      <code>{revision.slice(0, 7)}</code><Icon name="down" size={15} />
    </button>
    {show && <Dialog title="Preview version" close={() => setShow(false)}>
      <p>You're using <code>{revision.slice(0, 12)}</code>. {status}.</p>
      {revision.startsWith("dev-") ? <p>This is a development build.</p>
        : current === "unavailable" ? <p>Couldn’t check for updates. Try again later.</p>
        : !current ? <p>Checking for updates…</p>
        : current === revision ? <p>This tab is on the latest preview. It will keep this version until you choose to switch.</p>
        : <><p>Build <code>{current.slice(0, 12)}</code> is available. Switching resets this tab’s edits. Other tabs stay on their current version.</p>
          <a className="primary" href={"/v/" + current + "/"}>Use latest preview</a></>}
    </Dialog>}
  </>;
}
