import { useRef, useState, type FormEvent } from "react";
import { Dialog, DialogTrigger, Icon, revision } from "./Controls.tsx";
import { examples, type Scenario } from "./examples.ts";

export function Feedback({ scenario }: { scenario: Scenario | "gallery" }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("idle");
  const [steps,setSteps]=useState("");
  const [expected,setExpected]=useState("");
  const session=useRef(0);
  const busy=status==="saving";
  const long=steps.length>1500 || expected.length>1500;
  const valid=!!steps.trim() && !!expected.trim() && !long;
  function close(){
    session.current++;
    setOpen(false);
    setSteps("");
    setExpected("");
    setStatus("idle");
  }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || busy) return;
    const saving=session.current;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setStatus("saving");
    try {
      const response = await fetch("./api/feedback", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario, ...fields }), signal:AbortSignal.timeout(5000) });
      const saved=response.ok && (await response.json())?.saved===true;
      if (session.current===saving) setStatus(saved?"saved":"error");
    } catch { if (session.current===saving) setStatus("error"); }
  }
  return <>
    <DialogTrigger aria-label="Feedback" onClick={() => { setOpen(true); setStatus("idle"); }}>
      <Icon name="message"/><span className="optional">Feedback</span>
    </DialogTrigger>
    {open && <Dialog title="Feedback" close={close}>
      <p>{scenario === "gallery" ? "Examples" : examples[scenario].name} · <code>{revision.slice(0, 7)}</code></p>
      {status === "saved" ? <p role="status">Saved on this device. Thank you.</p> :
        <form className="feedback" onSubmit={send}>
          <label>Severity<select name="severity" disabled={busy}>
            <option value="minor">Minor issue</option>
            <option value="major">Major issue</option>
            <option value="blocking">Blocks the review</option>
          </select></label>
          <label>Steps<textarea name="steps" rows={3} required spellCheck={false} autoComplete="off" disabled={busy}
            aria-invalid={steps.length>1500} value={steps} onChange={e=>setSteps(e.target.value)} placeholder="What did you do and what happened?" /></label>
          <label>Expected behavior<textarea name="expected" rows={2} required spellCheck={false} autoComplete="off" disabled={busy}
            aria-invalid={expected.length>1500} value={expected} onChange={e=>setExpected(e.target.value)} /></label>
          <small>This stays on this device. Leave out names and account details.</small>
          {long ? <p role="alert">Use up to 1,500 characters in each field.</p>
            : status === "error" && <p role="alert">Couldn’t confirm the save. Your draft is still here.</p>}
          <button className="primary" disabled={busy||!valid}>{busy?"Saving…":"Save locally"}</button>
        </form>}
    </Dialog>}
  </>;
}
