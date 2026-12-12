import {useState} from "react";
import type {PolicyCase} from "./policyExamples.ts";
import {limits,policyModel,type PolicyModel,type Clause} from "../server/shared/policy.ts";
import {Icon} from "./Controls.tsx";

function remap(m:PolicyModel,change:(id:number)=>number):PolicyModel {
  const shift=(n:number)=>n===0?0:Math.sign(n)*change(Math.abs(n));
  return {...m,ask:shift(m.ask),given:m.given.map(shift),
    rules:m.rules.map(r=>({...r,when:r.when.map(shift),then:shift(r.then)}))};
}

type ModelProps={model:PolicyModel;change:(patch:Partial<PolicyModel>)=>void};
function Vocabulary({model:m,change}:ModelProps) {
  const count=m.facts.length+m.outcomes.length;
  return <div className="pa-vocab">{(["facts","outcomes"] as const).map(part=>{
    const facts=part==="facts";
    const label=facts?"circumstance":"outcome";
    const add=()=>{
      const updated=facts?remap(m,n=>n>m.facts.length?n+1:n):m;
      change({...updated,[part]:[...m[part],""]});
    };
    return <section key={part}>
      <h3>{facts?"Circumstances":"Outcomes"}</h3>
      <p>{facts?"Starting facts that can vary independently.":"Actions or facts determined by the rules."}</p>
      {m[part].map((word,i)=>{
        const id=i+1+(facts?0:m.facts.length);
        const set=(name:string)=>change({[part]:m[part].map((s,j)=>i===j?name:s)});
        return <div className="pa-field" key={i}>
          <input aria-label={(facts?"Circumstance ":"Outcome ")+(i+1)} placeholder={facts?"e.g. Consent is given":"e.g. Share the reason"}
            value={word} onChange={e=>set(e.target.value)}/>
          <button aria-label={"Remove "+label+" "+(i+1)} onClick={()=>{
            const updated=remap(m,n=>n===id?0:n>id?n-1:n);
            change({...updated,[part]:m[part].filter((_,j)=>j!==i)});
          }}><Icon name="close"/></button>
        </div>;
      })}
      <button className="pa-add" disabled={count>=limits.symbols||m[part].length>=limits[part]} onClick={add}>+ Add {label}</button>
    </section>;
  })}</div>;
}

function SelectLiteral({names,n,change,label,empty="Choose a statement"}:{
  names:string[];n:number;change:(n:number)=>void;label:string;empty?:string;
}){
  return <select aria-label={label} value={n} onChange={e=>change(Number(e.target.value))}>
    <option value="0">{empty}</option>
    {names.map((name,i)=><option key={i+1} value={i+1}>{name||"Unnamed statement"}</option>)}
    <optgroup label="Negative">
      {names.map((name,i)=><option key={-i-1} value={-i-1}>Not · {name||"Unnamed statement"}</option>)}
    </optgroup>
  </select>;
}

function Literals({names,items,change,label,add,limit}:{
  names:string[];items:number[];change:(result:number[])=>void;label:string;add:string;limit:number;
}) {
  return <>{items.map((n,i)=><div className="pa-field" key={i}>
    <SelectLiteral names={names} n={n} label={label+" "+(i+1)} change={value=>change(items.map((k,j)=>i===j?value:k))}/>
    <button aria-label={"Remove "+label+" "+(i+1)} onClick={()=>change(items.filter((_,j)=>j!==i))}><Icon name="close"/></button>
  </div>)}
  <button className="pa-add" disabled={items.length>=limit||items.length>=names.length} onClick={()=>change([...items,0])}>+ {add}</button></>;
}

export function PolicyEditor({session,save,close}:{session:PolicyCase;save:(c:PolicyCase)=>void;close:()=>void}) {
  const [m,set]=useState(session.model);
  const [changed,modify]=useState(false);
  const pages=session.pages??[{page:1,text:[...new Set(session.model.rules.map(r=>r.quote))].join("\n")}];
  const [page,go]=useState(pages[0].page);
  const names=[...m.facts,...m.outcomes];
  const change=(patch:Partial<PolicyModel>)=>{modify(true);set({...m,...patch});};
  function updateRule(i:number,patch:Partial<Clause>){
    change({rules:m.rules.map((r,j)=>i===j?{...r,...patch}:r)});
  }
  const schema=policyModel.safeParse(m);
  const missing=m.rules.findIndex(r=>!pages.some(p=>p.page===r.page&&p.text.includes(r.quote.trim())));
  const issues=m.unresolved.length?"Review each uncertainty before continuing.":
    names.some(n=>!n.trim())?"Name each statement.":m.outcomes.length===0?"Add at least one outcome.":
    m.rules.length===0?"Add a rule from the document.":
    m.rules.some(r=>!r.then||r.when.includes(0))||m.given.includes(0)?"Choose a statement in each field.":
    m.rules.some(r=>!r.quote.trim())?"Add the original words behind each rule.":
    missing>=0?"Check the page and exact wording for rule "+(missing+1)+".":
    !schema.success?schema.error.issues[0].message:"";
  const source=pages.find(p=>p.page===page)!;
  return <section className="pa-panel pa-editor">
    <div className="pa-between"><h2>Define the rules</h2><button className="secondary" onClick={close}>Cancel</button></div>
    <p>Name each statement once. Use positive or negative forms when connecting the rules. Asterisk checks the meaning you confirm.</p>
    <div className="pa-edit-layout">
      <aside><div className="pa-between"><h3>Source text</h3>
        {pages.length>1&&<select aria-label="Source page" value={page} onChange={e=>go(Number(e.target.value))}>
          {pages.map(p=><option key={p.page} value={p.page}>Page {p.page}</option>)}</select>}</div>
        <div tabIndex={0} className="pa-source">{source.text}</div>
        <p>Copy a passage into a rule, or select the passage here and choose Add rule.</p>
        <button className="secondary" disabled={m.rules.length>=limits.rules} onClick={()=>{
          const selection=window.getSelection()?.toString().trim()??"";
          const quoted=selection&&source.text.includes(selection)&&selection.length<=limits.quote?selection:"";
          change({rules:[...m.rules,{page,quote:quoted,kind:"rule",when:[],then:0}]});
          requestAnimationFrame(()=>document.getElementById("pa-rule-"+m.rules.length)?.scrollIntoView({block:"center"}));
        }}>+ Add rule</button>
      </aside>
      <div>
        {m.unresolved.map((issue,i)=><div className="pa-warning" key={i}>
          <strong>Check the interpretation</strong><p>{issue}</p>
          <button className="secondary" onClick={()=>change({unresolved:m.unresolved.filter((_,j)=>i!==j)})}>I addressed this</button>
        </div>)}
        <Vocabulary model={m} change={change}/>
        <section className="pa-setting">
          <h3>What should Lean check?</h3>
          {session.question&&<p>{session.question}</p>}
          <SelectLiteral names={names} n={m.ask} change={ask=>change({ask})} label="Claim to check" empty="Scan for conflicts"/>
          <p>Set only known starting facts. Leave the rest open to explore alternatives.</p>
          <Literals items={m.given} names={names} change={given=>change({given})} label="Starting fact" add="Add starting fact" limit={limits.symbols}/>
        </section>
        {m.rules.map((r,i)=><article key={i} id={"pa-rule-"+i} className="pa-setting">
          <div className="pa-between"><h3>Rule {i+1}</h3>
            <button aria-label={"Delete rule "+(i+1)} onClick={()=>change({rules:m.rules.filter((_,j)=>i!==j)})}>Delete rule</button></div>
          <label>Source page
            <select value={r.page} onChange={e=>{go(+e.target.value);updateRule(i,{page:+e.target.value});}}>
              {pages.map(p=><option key={p.page} value={p.page}>Page {p.page}</option>)}
            </select></label>
          <label>Exact quote
            <textarea rows={2} value={r.quote} onFocus={()=>go(r.page)} onChange={e=>updateRule(i,{quote:e.target.value})}/></label>
          <label>Role<select value={r.kind} onChange={e=>updateRule(i,{kind:e.target.value as Clause["kind"]})}>
            <option value="rule">Policy requirement</option>
            <option value="scope">Scope · defines what is possible</option>
          </select></label>
          {r.kind==="scope"&&<p>Scope removes impossible cases before checking duties. Never use it to hide an obligation.</p>}
          <b>{r.when.length?"If all conditions hold":"Applies in all cases"}</b>
          <Literals names={names} items={r.when} label={"Rule "+(i+1)+" condition"} add="Add condition" limit={limits.premises} change={when=>updateRule(i,{when})}/>
          <div><b>Then</b><SelectLiteral names={names} n={r.then} label={"Rule "+(i+1)+" conclusion"} change={then=>updateRule(i,{then})}/></div>
        </article>)}
      </div>
    </div>
    <div className="pa-between pa-controls"><span role="status">{issues||"Next, confirm the interpretation."}</span>
      <button className="primary" disabled={!!issues} onClick={()=>{
        if(schema.success)save({...session,model:schema.data,origin:changed?"Manual":session.origin,
          suggestion:changed?undefined:session.suggestion});
      }}>Review interpretation<Icon name="arrow"/></button></div>
  </section>;
}
