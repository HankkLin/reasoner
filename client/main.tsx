import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

declare const __REVISION__: string;

function App() {
  const [status, setStatus] = useState("Connecting");
  useEffect(() => {
    fetch("./api/health").then(res => res.json()).then(data => {
      setStatus(data.ok && data.version === __REVISION__ ? "Connected" : "Version mismatch");
    }).catch(() => setStatus("Offline"));
  }, []);
  return <main>
    <h1>Asterisk<span>*</span></h1>
    <p>Find the hidden condition that changes a decision.</p>
    <footer data-version={__REVISION__}><strong>{status}</strong> · {__REVISION__.slice(0, 12)}</footer>
  </main>;
}
createRoot(document.getElementById("root")!).render(<App />);
