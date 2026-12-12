import { possibleCondition } from "../server/shared/conditions.ts";

// Keep the entire source in the dialog. Only the requested paragraphs and
// their line numbers can pass the boundary into the rule editor.
export const byteLimit=64*1024;
export type Paragraph={start:number;end:number;text:string};
export type Excerpt={lines:string;focus?:string;withQuestion?:boolean;addedList?:string};

export function sourceNote(excerpt:Excerpt) {
  const source=excerpt.withQuestion ? "Your question and selected text" : excerpt.addedList ? "Selected text" : "Selected text only";
  return excerpt.lines+" · "+source+(excerpt.addedList?" · Last line added by you":"");
}

export function paragraphs(source:string):Paragraph[] {
  if(source.length>byteLimit || new TextEncoder().encode(source).length>byteLimit)
    throw Error("Use up to 64 KB of text. Include the full conditions that affect your question.");
  if(source.slice(1).includes("\ufeff") || !source.isWellFormed() || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069]/u.test(source))
    throw Error("Remove hidden control characters and use plain UTF-8 text.");
  const lines=source.replace(/^\ufeff/,"").split(/\r\n?|\n|\u2028|\u2029/);
  const result:Paragraph[]=[];
  let start=0;
  for (let i=0;i<=lines.length;i++) {
    if(lines[i]?.trim()) continue;
    if(i>start) result.push({start:start+1,end:i,text:lines.slice(start,i).join("\n").trim()});
    start=i+1;
    if(result.length>200) throw Error("Use up to 200 paragraphs. Include every condition relevant to the rule.");
  }
  if(!result.length)throw Error("Paste a rule or choose a text file with at least one paragraph.");
  return result;
}

export async function readDocument(file:File):Promise<string> {
  if(!/\.(?:txt|md)$/i.test(file.name))throw Error("Choose a .txt, .md or text PDF file, or paste plain text.");
  if(file.size>byteLimit)throw Error("Choose a file up to 64 KB.");
  let text:string;
  try { text=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer()); }
  catch { throw Error("Couldn’t read this file as UTF-8. Paste the relevant text instead."); }
  paragraphs(text);
  return text;
}

export function lineRange(p:Paragraph) {
  return p.start===p.end ? String(p.start) : p.start+"–"+p.end;
}

export function excerptQuestion(focus?:string) {
  return focus ? "Will "+focus+" stay when the plan expires?" : "Which benefits stay when the plan expires?";
}

// Catch obvious continuations, including Markdown list items and headings.
// This cue supplements the reader's review of every omitted paragraph.
export function startsCondition(text:string) {
  const heading=text.normalize("NFKC").replace(/^[\s*#_>+~•-]+/u,"");
  // Check "30 days" before stripping what could be a section number.
  if(possibleCondition.exec(heading)?.index===0) return true;
  const body=heading
    .replace(/^(?:(?:section|clause)\s+)?(?:\d+(?:\.\d+)*(?:[.)]\s*|\s+)|[a-z][.)]\s*)/iu,"")
    .replace(/^[*_]+/u,"");
  return /^but\b/i.test(body) || possibleCondition.exec(body)?.index===0;
}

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
export function findPhrases(parts:{text:string}[],value:string) {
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

export type SourceText={text:string;starts?:number[]};

export async function readPolicy(input:File,signal:AbortSignal):Promise<SourceText> {
  if(!/\.pdf$/i.test(input.name)) return {text:await readDocument(input)};
  if(input.size>4*1024*1024) throw Error("Choose a PDF up to 4 MB, or paste the relevant text.");
  if(await input.slice(0,5).text()!=="%PDF-") throw Error("This file doesn’t look like a PDF. Choose another file or paste the text.");
  signal.throwIfAborted();
  const [reader,buffer]=await Promise.all([import("./pdf.ts"),input.arrayBuffer()]);
  return reader.readPdf(new Uint8Array(buffer),signal);
}
