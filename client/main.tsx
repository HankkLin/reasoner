import { createRoot } from "react-dom/client";
import { PreviewVersion } from "./Controls.tsx";
import "./style.css";
import "./controls.css";

function App() {
  return <main>
    <h1>Asterisk<span>*</span></h1>
    <p>Find the hidden condition that changes a decision.</p>
    <footer><PreviewVersion /></footer>
  </main>;
}
createRoot(document.getElementById("root")!).render(<App />);
