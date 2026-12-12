import { spellingDifference } from "./spelling.ts";
import { possibleCondition } from "../server/shared/conditions.ts";

export function reviewNames(names:string[]) {
  return [...new Set(names)].filter(name=>{
    const text=name.normalize("NFKC");
    return possibleCondition.test(text) ||
      /\b(?:when|without|other than|but|not|only|valid for|in exchange for)\b/iu.test(text);
  });
}

export function NameWarning({names,agreed,onChange,disabled}:{
  names:string[]; agreed:boolean; onChange:(checked:boolean)=>void; disabled?:boolean;
}){
  if(!names.length) return null;
  return <div data-name-warning>
    <p role="status">Check {new Intl.ListFormat("en").format(names.map(name=>"“"+name+"”"))}. The replay treats each entry as a fixed benefit. If access is conditional, keep the condition in the proposed rule.</p>
    <label className="ack"><input type="checkbox" checked={agreed} disabled={disabled}
      onChange={e=>onChange(e.target.checked)}/>These are just benefit names.</label>
  </div>;
}

export function SpellingCheck({pairs,agreed,onChange,disabled}:{
  pairs:[string,string][]; agreed:boolean; onChange:(checked:boolean)=>void; disabled?:boolean;
}){
  if(!pairs.length)return null;
  function phrase(pair:[string,string]){
    const {prefix,suffix,first,second}=spellingDifference(pair);
    const word=(change:string)=><bdi>“{prefix}{change && <mark>{change}</mark>}{suffix}”</bdi>;
    return <>{word(first)} and {word(second)}</>;
  }
  return <div data-spelling data-name-warning>
    <p role="status"><strong>Check the spelling.</strong> {pairs.length===1
      ? <>{phrase(pairs[0])} count as different benefits.</>
      : "The replay treats these similar names as different benefits."} If both purchases unlock the same benefit, use the same spelling in both lists.</p>
    {pairs.length>1 && <ul aria-label="Similar benefit names" tabIndex={0}>
      {pairs.map((pair,index)=><li key={index}>{phrase(pair)}</li>)}
    </ul>}
    <label className="ack"><input type="checkbox" disabled={disabled} checked={agreed}
      onChange={e=>onChange(e.target.checked)}/>These are different benefits.</label>
  </div>;
}
