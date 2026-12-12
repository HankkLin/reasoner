import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { possibleCondition } from "../server/shared/conditions.ts";
import { Icon } from "./Controls.tsx";
import { lineRange, type Paragraph } from "./document.ts";

// Map each normalized character back to its full source grapheme. A
// ligature can expand before one match and an accent can shrink before
// the next. Searching never rewrites the passage shown or sent for review.
function forSearch(text:string,literal:boolean) {
  if(literal || text.normalize("NFKC")===text) return {source:text};
  const spans:{at:number;end:number}[]=[];
  let source="";
  for(const {index,segment} of new Intl.Segmenter("en").segment(text)){
    const unit=segment.normalize("NFKC");
    const span={at:index,end:index+segment.length};
    for(let n=0;n<unit.length;n++) spans.push(span);
    source+=unit;
  }
  return {source,spans};
}

type Hit={index:number;at:number;end:number};
function find(parts:Paragraph[],value:string) {
  if(value.length>120) return [];
  const pattern=value ? new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"giu")
    : new RegExp(possibleCondition,"giu");
  const hits:Hit[]=[];
  for(const [index,part] of parts.entries()){
    const {source,spans}=forSearch(part.text,!!value);
    for(const match of source.matchAll(pattern)){
      const at=match.index, end=at+match[0].length;
      hits.push({index,at:spans?.[at].at??at,end:spans?.[end-1].end??end});
    }
  }
  return hits;
}

type ListProps={
  parts:Paragraph[];
  selected:number[];
  pages?:number[];
  length:number;
  select:(indices:number[])=>void;
  edit:()=>void;
};
export function Passages({parts,selected,pages,length,select,edit}:ListProps){
  const [open,toggle]=useState(false);
  const [query,write]=useState("");
  const [index,jump]=useState(0);
  const input=useRef<HTMLInputElement>(null);
  const opener=useRef<HTMLButtonElement>(null);
  const list=useRef<HTMLDivElement>(null);
  const item=useRef<HTMLLabelElement>(null);
  const direct=useRef(false);
  const needle=query.trim();
  const conditions=useMemo(()=>find(parts,""),[parts]);
  const matches=useMemo(()=>open ? needle ? find(parts,needle) : conditions : [],[open,parts,needle,conditions]);
  const active=matches[index];
  const some=selected.length<parts.length;
  const outside=useMemo(()=>{
    const chosen=new Set(selected);
    const cues=chosen.size ? conditions.filter(hit=>!chosen.has(hit.index)) : [];
    return {cues,paragraphs:new Set(cues.map(hit=>hit.index)).size};
  },[conditions,selected]);
  const next=outside.cues.find(hit=>!active || hit.index>active.index ||
    (hit.index===active.index && hit.at>active.at)) ?? outside.cues[0];

  const line=next && parts[next.index].start+parts[next.index].text.slice(0,next.at).split("\n").length-1;

  useLayoutEffect(()=>{
    if(open && !direct.current) input.current?.focus();
  },[open]);
  function reveal(){
    if(!list.current || !item.current) return;
    const box=list.current;
    const label=item.current;
    const target=label.offsetHeight<=box.clientHeight ? label : label.querySelector("mark") ?? label;
    const distance=target.getBoundingClientRect().top-box.getBoundingClientRect().top;
    box.scrollTop+=distance-Math.max(0,(box.clientHeight-target.offsetHeight)/2);
    if(direct.current){
      direct.current=false;
      // Don't bring up a phone keyboard on a jump. When a paragraph is
      // too tall to fit, keep the focus ring on the highlighted wording.
      const control=target===label ? label.querySelector("input") : target;
      control?.focus({preventScroll:true});
      target.scrollIntoView({block:"nearest"});
    }
  }
  useLayoutEffect(reveal,[active]);

  // A cue can belong to a different plan. Move the reader to its source
  // without changing their selection or approving a condition.
  function review(){
    if(!next) return;
    direct.current=true;
    if(active===next) reveal();
    toggle(true);
    write("");
    jump(conditions.indexOf(next));
  }

  function close(){
    toggle(false);
    write("");
    jump(0);
    opener.current?.focus();
  }
  function move(by:number) {
    if(matches.length)jump(n=>(n+by+matches.length)%matches.length);
  }
  return <>
    <div className="source-tools">
      <button className="secondary" onClick={edit}><Icon name="back"/>Edit text</button>
      <button onClick={()=>select(some?parts.map((_,i)=>i):[])}>{some?"Select all":"Clear selection"}</button>
      <button className="find-toggle" ref={opener} aria-expanded={open}
        onClick={()=>open ? close() : toggle(true)}>Find{open && <Icon name="close" size={13}/>}</button>
      <small role="status">{selected.length} of {parts.length} · {length.toLocaleString("en-US")} / 1,200 characters</small>
    </div>
    {open && <div className="find-bar" onKeyDown={e=>{
      if(e.key==="Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    }}>
      <input ref={input} type="search" value={query} aria-label="Find in policy" placeholder="Plan, benefit or phrase"
        autoComplete="off" spellCheck={false} onChange={e=>{write(e.target.value);jump(0)}}
        onKeyDown={e=>{if(e.key==="Enter" && !e.nativeEvent.isComposing){e.preventDefault();move(e.shiftKey?-1:1)}}}/>
      <button aria-label="Previous match" className="secondary" disabled={matches.length<2} onClick={()=>move(-1)}><Icon name="arrow"/></button>
      <button aria-label="Next match" className="secondary" disabled={matches.length<2} onClick={()=>move(1)}><Icon name="arrow"/></button>
      <small data-matches role="status">{needle.length>120 ? "Search for up to 120 characters." :
        needle ? matches.length ? "Match "+(index+1)+" of "+matches.length : "No matching text" :
        matches.length ? "Possible condition "+(index+1)+" of "+matches.length+" · Type to search" : "Type a word or phrase to find it."}</small>
    </div>}
    <div ref={list} className="paragraphs" role="group" aria-label="Policy paragraphs">
      {parts.map((p,i)=>{
        const label=active?.index===i;
        return <label key={i} ref={label?item:null} aria-current={label?"true":undefined}>
          <input type="checkbox" checked={selected.includes(i)} onChange={e=>select(e.target.checked
            ? [...selected,i] : selected.filter(v=>v!==i))}/>
          <span><strong>{!!pages?.length && "Page "+pages.filter(row=>row<=p.start).length+" · "}
            {p.start===p.end?"Line ":"Lines "}{lineRange(p)}</strong>
            {label ? <>{p.text.slice(0,active.at)}<mark tabIndex={-1}>{p.text.slice(active.at,active.end)}</mark>{p.text.slice(active.end)}</> : p.text}
          </span>
        </label>;
      })}
    </div>
    {next && <div data-omitted>
      <span role="status">{outside.paragraphs} unselected {outside.paragraphs===1?"paragraph":"paragraphs"} may affect the rule.</span>
      <button onClick={review}>Review line {line}</button>
    </div>}
  </>;
}
