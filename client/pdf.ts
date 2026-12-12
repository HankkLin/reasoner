import { getDocument, PDFWorker, type PDFDocumentLoadingTask } from "pdfjs-dist";
import type { TextItem } from "pdfjs-dist/types/src/display/api.d.ts";
import ReaderPort from "pdfjs-dist/build/pdf.worker.min.mjs?worker";
import { byteLimit, paragraphs } from "./document.ts";

const layout = "The PDF layout is unclear. Paste the rule with its conditions in reading order.";
const tooMuch = "Use up to 64 KB of extracted text. Paste the relevant rules and their conditions.";
const unreadable = "Couldn’t read this PDF. Use an unlocked text PDF or paste the relevant rules.";
class ReadingIssue extends Error {}

// Support a single horizontal flow only. A second column, an overlapping
// line or an upward jump can silently attach a condition to another rule.
export function pageText(items: TextItem[], page: number) {
  let text="", end=0, previous=0, height=0, gap=false;
  for(const run of items) {
    if(!run.str.trim()) {
      gap ||= run.str.length>0;
      continue;
    }
    const [a,b,c,d,x,y]=run.transform;
    const size=run.height;
    if(![a,b,c,d,x,y,run.width,size].every(Number.isFinite) || a<=0 || d<=0 ||
      Math.abs(b)>.01 || Math.abs(c)>.01 || run.dir!=="ltr" || size<=0 || run.width<0)
      throw new ReadingIssue(layout);
    if(text) {
      const line=previous-y;
      const unit=Math.min(height,size);
      if(line < -unit*.2) throw new ReadingIssue(layout);
      if(line<unit*.4) {
        if(x-end > unit*3 || x-end < -unit*.3) throw new ReadingIssue(layout);
        if(gap || x-end>unit*.17 || /^\s/.test(run.str)) text+=" ";
      } else {
        if(line < unit*.72) throw new ReadingIssue(layout);
        const paragraph=line>unit*1.6 || /[.!?]$/u.test(text) || Math.max(height,size)>unit*1.25;
        text+=paragraph ? "\n\n" : " ";
      }
    }
    text+=run.str.trim();
    if(text.length>byteLimit) throw new ReadingIssue(tooMuch);
    end=x+run.width;
    previous=y;
    height=size;
    gap=/\s$/.test(run.str);
  }
  if(!text) throw new ReadingIssue("No readable text on page "+page+". Paste the wording from every relevant page.");
  return text;
}

async function extract(task:PDFDocumentLoadingTask,signal:AbortSignal) {
  const pdf=await task.promise;
  if(pdf.numPages>20) throw new ReadingIssue("Choose a PDF with up to 20 pages, or paste the relevant passages.");
  const starts:number[]=[];
  let text="",characters=0;
  for(let i=1;i<=pdf.numPages;i++) {
    signal.throwIfAborted();
    const page=await pdf.getPage(i);
    if(page.rotate) throw new ReadingIssue(layout);
    const reader=page.streamTextContent({disableNormalization:true}).getReader();
    const items:TextItem[]=[];
    while(true){
      const chunk=await reader.read();
      if(chunk.done) break;
      signal.throwIfAborted();
      for(const item of chunk.value.items) {
        if(!("str" in item)) continue;
        characters+=item.str.length;
        if(characters>byteLimit || items.length>=16_384) throw new ReadingIssue(tooMuch);
        items.push(item);
      }
    }
    if(text) text+="\n\n";
    starts.push(text.split("\n").length);
    text+=pageText(items,i);
    page.cleanup();
  }
  try { paragraphs(text); }
  catch(error) { throw new ReadingIssue((error as Error).message); }
  return {text,starts};
}

// The worker is bundled with this revision. Give it only local bytes. No
// document URL, remote resources, rendering, annotations or form execution.
export function readPdf(data:Uint8Array<ArrayBuffer>, cancel:AbortSignal) {
  return withPdf(data,cancel,extract,8000);
}

export async function withPdf<T>(data:Uint8Array<ArrayBuffer>,cancel:AbortSignal,
    read:(task:PDFDocumentLoadingTask,signal:AbortSignal)=>Promise<T>,timeout:number) {
  cancel.throwIfAborted();
  const port=new ReaderPort();
  const worker=PDFWorker.create({port,verbosity:0});
  const signal=AbortSignal.any([cancel,AbortSignal.timeout(timeout)]);
  let task:PDFDocumentLoadingTask | undefined;
  let stop!:()=>void;
  let fail!:()=>void;
  const interrupted=new Promise<never>((_,reject)=>{
    stop=()=>reject(new ReadingIssue("Reading stopped. Try a shorter PDF or paste the relevant rules."));
    fail=()=>reject(new ReadingIssue(unreadable));
    signal.addEventListener("abort",stop,{once:true});
    port.addEventListener("error",fail,{once:true});
  });
  try {
    task=getDocument({data,worker,verbosity:0,stopAtErrors:true,useWorkerFetch:false,useWasm:false,
      disableFontFace:true,useSystemFonts:false,enableXfa:false,disableAutoFetch:true,disableRange:true,disableStream:true});
    return await Promise.race([read(task,signal),interrupted]);
  } catch(error) {
    if(error instanceof ReadingIssue) throw error;
    throw new Error(unreadable);
  } finally {
    signal.removeEventListener("abort",stop);
    port.removeEventListener("error",fail);
    // Never wait on a worker that has timed out or failed to start.
    if(task && !signal.aborted)
      await Promise.race([task.destroy().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,250))]);
    worker.destroy();
    port.terminate();
  }
}

// In document analysis the reader can inspect the original order, edit a
// single page or explicitly exclude it. Never silently discard an exception.
export type ReadPage={page:number;text:string;issue?:"order"|"empty"|"error";edited?:boolean;omit?:boolean};

function tentative(items:TextItem[]) {
  let result="",prev:TextItem|undefined;
  for(const run of items) {
    const word=run.str.trim();
    if(!word)continue;
    if(prev) {
      const gap=run.transform[4]-prev.transform[4]-prev.width;
      const offset=Math.abs(run.transform[5]-prev.transform[5]);
      const unit=Math.max(1,Math.min(prev.height,run.height));
      result+=prev.hasEOL||offset>unit*.65||Math.abs(gap)>unit*3?"\n":gap>0.2*unit||/\s$/.test(prev.str)||/^\s/.test(run.str)?" ":"";
    }
    result+=word;
    prev=run;
  }
  return result;
}

export function readPages(bytes:Uint8Array<ArrayBuffer>,signal:AbortSignal) {
  return withPdf(bytes,signal,async(task,limited)=>{
    const doc=await task.promise;
    if(doc.numPages>100) throw new ReadingIssue("Choose a PDF of up to 100 pages or paste a specific section.");
    const pages:ReadPage[]=[];
    let size=0;
    for(let i=1;i<=doc.numPages;i++){
      limited.throwIfAborted();
      const page=await doc.getPage(i);
      try{
        const reader=page.streamTextContent({disableNormalization:true}).getReader();
        const items:TextItem[]=[];
        while(true){
          const chunk=await reader.read();
          limited.throwIfAborted();
          if(chunk.done)break;
          for(const item of chunk.value.items){
            if(!("str" in item))continue;
            size+=item.str.length;
            if(size>512000||items.length>=20000)throw new ReadingIssue("This PDF has too much text. Paste the relevant sections with their exceptions.");
            items.push(item);
          }
        }
        try{
          if(page.rotate) throw new ReadingIssue(layout);
          pages.push({page:i,text:pageText(items,i)});
        }catch{
          const text=tentative(items);
          pages.push({page:i,text,issue:text?"order":"empty"});
        }
      }catch(e){
        limited.throwIfAborted();
        if(e instanceof ReadingIssue)throw e;
        pages.push({page:i,text:"",issue:"error"});
      }finally{page.cleanup();}
    }
    return pages;
  },25000);
}
