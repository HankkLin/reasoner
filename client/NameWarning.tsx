import { possibleCondition } from "../server/shared/conditions.ts";

export function reviewNames(names:string[]) {
  return [...new Set(names)].filter(name=>{
    const text=name.normalize("NFKC");
    return possibleCondition.test(text) ||
      /\b(?:after|before|until|provided|while|when|without|other than|but|not|only|valid for|in exchange for)\b/iu.test(text);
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
