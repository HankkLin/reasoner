import {readBytes} from "./document.ts";
import type {ReadPage} from "./pdf.ts";
import type {PolicyModel,Clause} from "../server/shared/policy.ts";

export type Source={pages:ReadPage[];file:"pdf"|"text";question:string;reviewed:boolean};
export const emptySource=():Source=>({pages:[{page:1,text:""}],file:"text",question:"",reviewed:false});
export function selectedPages(s:Source) {
  return s.pages.filter(p=>!p.omit).map(({page,text})=>({page,text}));
}

export async function openSource(file:File,signal:AbortSignal):Promise<Pick<Source,"file"|"pages">> {
  const pdf=/\.pdf$/i.test(file.name);
  if(!pdf&&!/\.(txt|md)$/i.test(file.name))throw Error("Choose a PDF, UTF-8 text or Markdown file.");
  if(file.size>(pdf?12*1024*1024:512000))throw Error("Use a PDF up to 12 MB or a text file up to 512 KB.");
  const bytes=new Uint8Array(await readBytes(file,signal));
  if(pdf){
    if(String.fromCharCode(...bytes.subarray(0,5))!=="%PDF-")
      throw Error("This file has no PDF header. Choose another copy or paste the policy text.");
    const reader=await import("./pdf.ts");
    return {file:"pdf",pages:await reader.readPages(bytes,signal)};
  }
  let text:string;
  try{text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);}
  catch{throw Error("Couldn’t read UTF-8 text. Paste the wording instead.");}
  if(!text.trim())throw Error("The text file was empty.");
  return {file:"text",pages:[{page:1,text}]};
}

// A local shorthand for people who prefer to enter the rules directly.
// Only explicit arrows are recognized. Unreadable lines remain visible.
export function localDraft(s:Source):PolicyModel {
  const pages=selectedPages(s);
  const lines=pages.flatMap(({page,text})=>text.split(/\r?\n/).filter(line=>line.trim()).map(quote=>({quote:quote.trim(),page})));
  const explicit=lines.filter(({quote})=>quote.includes("->"));
  const blank:PolicyModel={facts:[],outcomes:[],rules:[],ask:0,given:[],unresolved:[]};
  if(!explicit.length)return blank;
  const key=(word:string)=>word.trim().replace(/^!\s*/,"").trim();
  const specs=lines.map(({quote,page})=>{
    const parts=quote.split("->");
    const when=parts[0].split("&").map(s=>s.trim()).filter(Boolean);
    const effect=parts[1]?.trim();
    if(parts.length!==2 || !effect || effect.includes("&") || when.length>8 ||
       [effect,...when].some(v=>!key(v)||key(v).includes("!")||key(v).length>92))
      throw Error("Use one rule per line in the form A & !B -> C, or remove the arrows to build rules manually.");
    return {when,effect,page,quote};
  });
  const outcomes=Array.from(new Set(specs.map(r=>key(r.effect))));
  const facts=Array.from(new Set(specs.flatMap(r=>r.when.map(key)).filter(x=>!outcomes.includes(x))));
  if(outcomes.length>10||facts.length>8||facts.length+outcomes.length>13||specs.length>20)
    throw Error("Select a smaller scope with up to 8 circumstances, 10 outcomes, 13 total statements and 20 rules.");
  const id=(v:string)=>([...facts,...outcomes].indexOf(key(v))+1)*(v.startsWith("!")?-1:1);
  const rules=specs.map(({when,effect,page,quote}):Clause=>({when:when.map(id),then:id(effect),page,quote,kind:"rule"}));
  return {...blank,facts,outcomes,rules};
}
