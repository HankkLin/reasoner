import { useState, type FormEvent } from "react";
import { Dialog, Icon, revision } from "./Controls.tsx";
import { examples, type Scenario } from "./examples.ts";

export function Feedback({ scenario }: { scenario: Scenario | "gallery" }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("idle");
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setStatus("saving");
    try {
      const response = await fetch("./api/feedback", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario, ...fields }) });
      setStatus(response.ok ? "saved" : "error");
    } catch { setStatus("error"); }
  }
  return <>
    <button aria-label="Feedback" onClick={() => { setOpen(true); setStatus("idle"); }}>
      <Icon name="message"/><span className="optional">Feedback</span>
    </button>
    {open && <Dialog title="Feedback" close={() => setOpen(false)}>
      <p>{scenario === "gallery" ? "Examples" : examples[scenario].name} · <code>{revision.slice(0, 7)}</code></p>
      {status === "saved" ? <p role="status">Saved on this device. Thank you.</p> :
        <form className="feedback" onSubmit={send}>
          <label>Severity<select name="severity">
            <option value="minor">Minor issue</option>
            <option value="major">Major issue</option>
            <option value="blocking">Blocks the review</option>
          </select></label>
          <label>Steps<textarea name="steps" rows={3} required maxLength={1500} placeholder="What did you do and what happened?" /></label>
          <label>Expected behavior<textarea name="expected" rows={2} required maxLength={1500} /></label>
          <small>This stays on this device. Leave out names and account details.</small>
          {status === "error" && <p role="alert">Couldn’t save. Check both fields and try again.</p>}
          <button className="primary" disabled={status === "saving"}>Save locally</button>
        </form>}
    </Dialog>}
  </>;
}
