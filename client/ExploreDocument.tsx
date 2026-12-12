import {useEffect,useRef,useState} from "react";
import type {Clause,PolicyModel} from "../server/shared/policy.ts";
import {Dialog,Icon} from "./Controls.tsx";

type Pages={page:number;text:string}[];
function Passage({text,quote}:{text:string;quote:string}){
  const highlight=useRef<HTMLElement>(null);
  useEffect(()=>{
    const ticket=requestAnimationFrame(()=>highlight.current?.scrollIntoView({block:"center"}));
    return ()=>cancelAnimationFrame(ticket);
  },[]);
  const offset=text.indexOf(quote);
  return <div className="pa-original" tabIndex={0} aria-label="Page text">
    {text.slice(0,offset)}<mark ref={highlight}>{quote}</mark>{text.slice(offset+quote.length)}
  </div>;
}
export function SourceLink({pages,rule}:{pages?:Pages;rule:Clause}){
  const [show,toggle]=useState(false);
  const text=pages?.find(p=>p.page===rule.page)?.text;
  if(!text?.includes(rule.quote))return null;
  return <>
    <button className="pa-see" onClick={()=>toggle(true)} aria-haspopup="dialog"
      aria-label={"View in document · Page "+rule.page}>View in document <Icon name="arrow" size={15}/></button>
    {show&&<Dialog title={"Page "+rule.page+" · Source text"} close={()=>toggle(false)}>
      <p>The highlighted words support this step. Surrounding text is included for context.</p>
      <Passage text={text} quote={rule.quote}/>
    </Dialog>}
  </>;
}

export function ChangeFacts({model,original,busy,apply}:{model:PolicyModel;original:PolicyModel;busy:boolean;apply:(m:PolicyModel)=>void}){
  const [given,choose]=useState(model.given);
  if(!model.facts.length)return null;
  const ordered=(ids:number[])=>[...ids].sort((a,b)=>Math.abs(a)-Math.abs(b));
  const unchanged=ordered(given).join()===ordered(model.given).join();
  return <details className="pa-panel pa-hypothesis">
    <summary>What if? <span>Try a different situation</span></summary>
    <p>Change a condition and check the same rules again. Your original answer stays available. This runs locally at no extra cost.</p>
    {model.facts.map((label,index)=>{
      const i=index+1;
      const value=given.includes(i)?"yes":given.includes(-i)?"no":"open";
      return <label key={i}>{label}
        <select aria-label={label} value={value} disabled={busy} onChange={event=>{
          const next=given.filter(x=>Math.abs(x)!==i),value=event.target.value;
          if(value!=="open")next.push(value==="yes"?i:-i);
          choose(ordered(next));
        }}>
          <option value="open">Unspecified</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </label>;
    })}
    <button className="primary" disabled={busy||unchanged} onClick={()=>apply({...original,given})}>
      Check this change<Icon name="arrow"/></button>
  </details>;
}
