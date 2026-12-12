import { useLayoutEffect, useRef, useState } from "react";
import { CombinationReview } from "./CombinationReview.tsx";
import type { Membership, MembershipResult } from "../server/membership.ts";
import { Dialog, revision } from "./Controls.tsx";
import { compareExpiry, summary } from "./comparison.ts";
import "./comparison.css";

export function Comparison({scenario, original, repaired, close}:{
  scenario:Membership; original:MembershipResult; repaired:MembershipResult; close:()=>void;
}) {
  const [more,setMore]=useState(false);
  const box=useRef<HTMLDivElement>(null);
  const switchMode=useRef(false);
  function change(value:boolean){switchMode.current=true;setMore(value);}
  useLayoutEffect(()=>{
    if(!switchMode.current) return;
    switchMode.current=false;
    box.current?.closest("dialog")?.scrollTo(0,0);
    const key=more?".guide":".try-extra";
    box.current?.querySelector<HTMLButtonElement>(key)?.focus({preventScroll:true});
  },[more]);
  const rows=compareExpiry(original,repaired);
  const restored=rows.filter(r=>r.original==="Lost" && r.repaired==="Kept").length;
  function save(){
    const url=URL.createObjectURL(new Blob([summary(original,repaired,revision)],{type:"text/plain;charset=utf-8"}));
    const download=document.createElement("a");
    download.href=url;
    download.download="asterisk-review.txt";
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <Dialog title={more?"Try more purchases":"Compare rules"} close={close}>
    <div className="comparison" ref={box}>
      {more?<CombinationReview scenario={scenario} back={()=>change(false)}/>:<>
      <p>Same purchases, same expiry. The repair protects <strong>{restored===1?"one benefit":restored+" benefits"}</strong> by removing only the expired plan’s grants.</p>
      <table>
        <caption className="visually-hidden">Benefits after expiry under each rule</caption>
        <thead><tr><th scope="col">Benefit</th><th scope="col">Original</th><th scope="col">Repair</th></tr></thead>
        <tbody>
          {rows.map(row=><tr key={row.name}>
            <th scope="row"><span>#{row.n}</span> {row.name}</th>
            <td data-effect={row.original}>{row.original}</td>
            <td data-effect={row.repaired}>{row.repaired}</td>
          </tr>)}
        </tbody>
      </table>
      <p><strong>Lost</strong> means the rule took away access that another purchase still covers. <strong>Ends</strong> means nothing else covers it.</p>
      <p className="caption">{repaired.proof
        ?"Lean checked the repaired removal operation for one user. The rule text, grants and billing are outside that proof."
        :"The matching proof was unavailable. This comparison covers only the replay."}</p>
      <button className="secondary try-extra" onClick={()=>change(true)}>Try more purchases</button>
      <div className="summary-download">
        <span>Local text file with benefit numbers. Names and rule text are omitted.</span>
        <button className="secondary" onClick={save}>Download summary</button>
      </div>
      </>}
    </div>
  </Dialog>;
}
