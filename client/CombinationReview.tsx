import { useLayoutEffect, useRef, useState } from "react";
import type { Membership } from "../server/membership.ts";
import type { Combinations } from "../server/combinations.ts";
import { benefitList, consistentLabels } from "../server/shared/benefits.ts";
import { spellingPairs } from "./spelling.ts";
import { NameWarning, reviewNames, SpellingCheck } from "./NameWarning.tsx";
import { Icon } from "./Controls.tsx";
import { completeTable } from "./checkTable.ts";
import { post } from "./api.ts";

export function CombinationReview({scenario,back,standalone=false}:{scenario:Membership;back:()=>void;standalone?:boolean}) {
  const [literal,acceptNames]=useState(false);
  const [separate,acceptDistinct]=useState(false);
  const [extras,change]=useState<string[]>([]);
  const [answer,setAnswer]=useState<Combinations>();
  const [busy,setBusy]=useState(false);
  const [onlyLosses,filter]=useState(false);
  const [page,setPage]=useState(0);
  const fields=useRef<HTMLFieldSetElement>(null);
  const added=useRef<number|null>(null);
  const results=useRef<HTMLDivElement>(null);
  const products=scenario.facts.products;
  useLayoutEffect(()=>{
    if(added.current===null) return;
    const field=fields.current;
    (field?.querySelectorAll("input")[added.current] ?? field?.querySelector<HTMLButtonElement>(".secondary"))?.focus();
    added.current=null;
  },[extras.length]);
  useLayoutEffect(()=>{
    if (!answer?.ok) return;
    results.current?.focus({preventScroll:true});
    results.current?.scrollIntoView({block:"start"});
  },[answer]);
  const lists=extras.map(benefitList);
  const invalid=lists.some(list=>!list);
  const consistent=consistentLabels([...products.flatMap(p=>p.benefits),...lists.flatMap(r=>r??[])]);
  const valid=consistent&&!invalid;
  const flagged=valid ? reviewNames(lists.flatMap(list=>list??[])) : [];
  const expiring=products.find(p=>p.id===scenario.rules.target)!;
  const pairs=valid ? spellingPairs(expiring.benefits,lists.map(list=>list??[])) : [];
  const ready=valid && (!flagged.length || literal) && (!pairs.length || separate);
  const total=2**(products.length+extras.length-1);

  function update(next:string[]) {
    change(next);
    acceptNames(false);
    acceptDistinct(false);
    setAnswer(undefined);
    filter(false);
    setPage(0);
  }

  async function check(){
    if(!ready||busy) return;
    setAnswer(undefined);
    setBusy(true);
    filter(false);
    setPage(0);
    try {
      const additions=lists.map((benefits,i)=>({id:"Purchase "+(i+1),kind:"one-time" as const,benefits:benefits!}));
      const input={...scenario,facts:{products:[...products,...additions]}};
      const data=await post<Combinations>("combinations",input);
      if (!completeTable(input,data)) throw Error("Incomplete or inconsistent replay");
      setAnswer(data);
    } catch {
      setAnswer({ok:false,message:"The local comparison was interrupted. Check the cases again."});
    } finally {setBusy(false)}
  }
  const rows=answer?.ok?answer.rows.filter(row=>!onlyLosses||row.lost.length):[];
  const describe=(values:string[])=>values.length?new Intl.ListFormat("en").format(values):"None";
  const size=5;
  return <div className="combinations">
    <button onClick={back} className="guide"><Icon name="back" size={16}/>{standalone?"Back to replay":"Back to comparison"}</button>
    <p>{scenario.rules.target} expires in every case. Each other purchase can be present or absent.</p>
    {standalone && <p className="caption">{scenario.rules.expiry==="associated"
      ?"Your rule removes every benefit linked to "+scenario.rules.target+"."
      :"Your rule removes only the grants from "+scenario.rules.target+"."}</p>}
    <div className="assumed">{products.map(p=><div key={p.id}><strong>{p.id}</strong> · {describe(p.benefits)}</div>)}</div>
    <fieldset disabled={busy} ref={fields}>
      <legend className="visually-hidden">Extra one-time purchases</legend>
      {extras.map((text,i)=><div key={i}>
        <label>Purchase {i+1} grants<input value={text} spellCheck={false} autoComplete="off" placeholder="Chat, Studio"
          onChange={e=>update(extras.map((old,j)=>i===j?e.target.value:old))}/></label>
        <button aria-label={"Remove purchase "+(i+1)} onClick={()=>{added.current=i;update(extras.filter((_,j)=>i!==j));}}><Icon name="close"/></button>
      </div>)}
      <button disabled={products.length+extras.length>=8} onClick={()=>{added.current=extras.length;update([...extras,""]);}} className="secondary">Add purchase</button> <small>{products.length+extras.length} of 8 purchases</small>
    </fieldset>
    <NameWarning names={flagged} agreed={literal} disabled={busy} onChange={checked=>{acceptNames(checked);setAnswer(undefined)}}/>
    <SpellingCheck pairs={pairs} agreed={separate} disabled={busy} onChange={checked=>{acceptDistinct(checked);setAnswer(undefined)}}/>
    {!valid && <p role="alert">{invalid?"List 1 to 8 distinct benefits per purchase, separated by commas.":"Use matching capitalization for shared benefits."}</p>}
    <div className="source-tools">
      <button className="primary" disabled={busy||!ready} onClick={check}>{busy?"Checking…":"Check combinations"}</button>
      <small>{total} possible sets</small>
    </div>
    {answer && !answer.ok && <p role="alert">{answer.message}</p>}
    {answer?.ok && <>
      <div role="status" className="counts" ref={results} tabIndex={-1}>
        <div data-loss={!!answer.conflicts}><strong>{answer.conflicts} of {total}</strong> wrongly lose access when all linked benefits are removed</div>
        <div><strong>{answer.repairedConflicts} of {total}</strong> wrongly lose access when only the plan’s grants are removed</div>
      </div>
      <p className="caption">Each set counts once. This is a hypothetical replay, with no estimate of customer frequency or separate Lean proof.</p>
      {answer.conflicts>0 && <label className="ack"><input type="checkbox" checked={onlyLosses}
        onChange={e=>{filter(e.target.checked);setPage(0)}}/>Show only cases with a loss</label>}
      <table>
        <caption className="visually-hidden">Results by other active purchases</caption>
        <thead><tr><th scope="col">Other purchases</th><th scope="col">Lost in error</th><th scope="col">Ends normally</th></tr></thead>
        <tbody>{rows.slice(page*size,(page+1)*size).map((r,i)=><tr key={i}>
          <th scope="row">{describe(r.others)}</th>
          <td data-effect={r.lost.length?"Lost":undefined}>{describe(r.lost)}</td>
          <td>{describe(r.ends)}{r.stillLost.length>0 && <span> · Still lost {describe(r.stillLost)}</span>}</td>
        </tr>)}</tbody>
      </table>
      {rows.length>size && <div className="pages">
        <button disabled={!page} onClick={()=>setPage(page-1)} aria-label="Previous combinations"><Icon name="back"/></button>
        <span role="status">{page*size+1}–{Math.min((page+1)*size,rows.length)} of {rows.length}</span>
        <button disabled={(page+1)*size>=rows.length} onClick={()=>setPage(page+1)} aria-label="Next combinations"><Icon name="next"/></button>
      </div>}
    </>}
  </div>;
}
