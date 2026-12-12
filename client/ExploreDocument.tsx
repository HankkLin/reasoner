import {useEffect,useRef,useState} from "react";
import {setQuantity,type Clause,type PolicyModel} from "../server/shared/policy.ts";
import {Dialog,DialogTrigger,Icon} from "./Controls.tsx";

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
export function SourceLink({pages,rule}:{pages?:Pages;rule:Pick<Clause,"page"|"quote">}){
  const [show,toggle]=useState(false);
  const text=pages?.find(p=>p.page===rule.page)?.text;
  if(!text?.includes(rule.quote))return null;
  return <>
    <DialogTrigger className="pa-see" onClick={()=>toggle(true)}
      aria-label={"View in document · Page "+rule.page}>View in document <Icon name="arrow" size={15}/></DialogTrigger>
    {show&&<Dialog back title={"Page "+rule.page+" · Source text"} close={()=>toggle(false)}>
      <p>The highlighted words support this step. Surrounding text is included for context.</p>
      <Passage text={text} quote={rule.quote}/>
    </Dialog>}
  </>;
}

export function ChangeFacts({model,original,busy,apply}:{model:PolicyModel;original:PolicyModel;busy:boolean;apply:(m:PolicyModel)=>void}){
  const [draft,change]=useState(model);
  const {given}=draft;
  const measured=new Set(draft.measures?.flatMap(m=>m.cuts.map(c=>c.id)));
  if(!model.facts.length)return null;
  const ordered=(ids:number[])=>[...ids].sort((a,b)=>Math.abs(a)-Math.abs(b));
  const unchanged=ordered(given).join()===ordered(model.given).join()&&JSON.stringify(draft.measures)===JSON.stringify(model.measures);
  return <details className="pa-panel pa-hypothesis">
    <summary><Icon name="sliders"/>What if? <span>Change a condition</span></summary>
    <p>Change a condition and check the same rules again. Your original answer stays available. This runs locally at no extra cost.</p>
    {draft.measures?.map((m,i)=><label key={m.label}>{m.label}
      <input type="number" inputMode="numeric" min={0} max={1000000000} step={1} placeholder="Unspecified"
        disabled={busy} value={m.value??""} onChange={event=>{
          const raw=event.target.value,n=Number(raw);
          if(raw===""||Number.isSafeInteger(n)&&n>=0&&n<=1e9)change(setQuantity(draft,i,raw===""?null:n));
        }}/>
    </label>)}
    {model.facts.map((label,index)=>{
      const i=index+1;
      if(measured.has(i))return null;
      const value=given.includes(i)?"yes":given.includes(-i)?"no":"open";
      return <label key={i}>{label}
        <select aria-label={label} value={value} disabled={busy} onChange={event=>{
          const next=given.filter(x=>Math.abs(x)!==i),value=event.target.value;
          if(value!=="open")next.push(value==="yes"?i:-i);
          change({...draft,given:ordered(next)});
        }}>
          <option value="open">Unspecified</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </label>;
    })}
    <button className="primary" disabled={busy||unchanged} onClick={()=>apply({...original,given,measures:draft.measures})}>
      Check this change<Icon name="arrow"/></button>
  </details>;
}
