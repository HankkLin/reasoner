import type { Scenario } from "./examples.ts";

// The same print motif appears at full size in a case and as a miniature in the index.
export function Artwork({ id, custom }: { id: Scenario; custom?: boolean }) {
  const orange = "#e34b20";
  const ink = "#27372f";
  const cream = "#fbfaf3";
  return <svg className="art" viewBox="0 0 340 180" fill="none" aria-hidden="true">
    <g stroke="#b4b8aa" strokeDasharray="3 5">
      <path d="M12 90H328M170 8V172"/><ellipse cx="170" cy="90" rx="147" ry="64"/>
    </g>
    {id === "membership" && <>
      <g transform="rotate(-10 140 87)">
        <rect x="47" y="21" width="183" height="112" rx="11" fill={ink}/>
        <g fill={cream}><text x="65" y="52" fontSize="15" fontWeight="600">Lifetime</text>
          <path d="M65 101h65v3H65zM65 109h32v3H65z"/><path d="M186 41c-14-14-24 16-8 14 9 0 13-17 23-17 15 2 5 29-7 12" stroke={cream} strokeWidth="3" fill="none" /></g>
      </g>
      <g transform="rotate(9 208 107)">
        <rect x="120" y="52" width="176" height="107" rx="10" fill={orange} stroke="var(--paper)" strokeWidth="4"/>
        <text x="138" y="84" fontSize="16" fontWeight="700" fill="white">{custom ? "Plan" : "Pro"}</text>
        <path d="M140 133h52M140 140h28" stroke={cream} strokeWidth="3"/>
        <path d="M252 83v51M226 109h52M234 91l36 36M234 127l36-36" stroke={cream} strokeWidth="8" />
      </g>
    </>}
    {id === "graduation" && <g transform="rotate(-6 170 90)">
      <path fill={ink} d="m51 79 120-59 120 59-120 56z" />
      <path fill={ink} d="M99 111v23c49 35 97 35 144 0v-23l-72 33z"/>
      <path stroke={orange} strokeWidth="6" d="m169 77 100 20v35"/><circle fill={orange} cx="269" cy="138" r="10"/>
    </g>}
    {id === "string" && [0,1].map(i => <g key={i} transform={"translate(" + (62+i*106) + " " + (26+i*24) + ") rotate(" + (i ? 8 : -8) + " 54 60)"}>
      <rect width="109" height="105" fill={i ? orange : ink} rx="10"/>
      <path stroke={cream} strokeWidth="4" d="M1 28h107M24 3v14M87 3v14"/>
      <text x="54" y="80" fill={cream} textAnchor="middle" fontFamily="Georgia" fontSize="48">{i ? "12" : "05"}</text>
    </g>)}
    {id === "bilt" && <g transform="translate(170 90)" stroke="var(--paper)" strokeWidth="5">
      <path d="M0 0V-74A74 74 0 0 1 64 37Z" fill={orange}/>
      <path d="M0 0 64 37A74 74 0 0 1-64 37Z" fill={ink}/>
      <path d="M0 0-64 37A74 74 0 0 1 0-74Z" fill="#a4b1a4"/>
    </g>}
    {id === "peri" && Array.from({length:7},(_,i) => <circle key={i} cx={(i%4)*58+(i>3 ? 112 : 83)}
      cy={i>3 ? 122 : 60} r="23" strokeWidth="4" stroke={i<5 ? ink : orange}
      fill={i<5 ? ink : cream} strokeDasharray={i<5 ? undefined : "6 4"}/>)}
    {id === "netlify" && <g transform="rotate(-12 170 90)">
      <path d="M83 28h111l66 62-66 62H83Z" fill={ink}/><circle cx="228" cy="90" r="9" fill={cream}/>
      <text x="110" y="120" fontFamily="Georgia" fontSize="88" fill={cream}>%</text>
      <path d="M228 90q84-18 73 27" stroke={orange} strokeWidth="5" />
    </g>}
    {id === "vert" && <>
      <path d="M90 54 170 15l80 39-80 41Z" fill="#a4b1a4"/><path d="M90 59v67l78 39V99Z" fill={ink}/>
      <path d="M174 99v66l76-39V59Z" fill={orange}/><path d="m130 35 83 40v30" stroke={cream} strokeWidth="13" />
    </>}
  </svg>;
}
