import {limits} from "./shared/policy.ts";
import type {Selection} from "./shared/translation.ts";

// Keep offsets on the server. The provider can refer to a passage by number
// without copying its wording back or joining separate pages into one quote.
type Span={start:number;end:number};
export function indexPassages(input:Selection){
  let partial=false,total=0;
  const indexed=input.pages.map(({page,text})=>{
    const spans:Span[]=[];
    const lines:Record<string,string>={};
    function add(a:number,b:number){
      while(a<b&&/\s/u.test(text[a]))a++;
      while(b>a&&/\s/u.test(text[b-1]))b--;
      if(a>=b)return;
      if(spans.length>=99999||total>=200000){partial=true;return;}
      total++;
      spans.push({start:a,end:b});
      lines[spans.length]=text.slice(a,b);
    }
    let from=0;
    const cut=(end:number)=>{
      while(end-from>460){
        const space=text.lastIndexOf(" ",from+450);
        const stop=space>from+220?space:from+450;
        add(from,stop);
        from=stop;
      }
      add(from,end);from=end;
    };
    // Group wrapped PDF lines into sentences, keeping headings and bullets
    // adjacent to the clause they qualify.
    for(const match of text.matchAll(/(?:[.?!。！？](?=\s|$)|\n\s*\n|\n(?=\s*[•▪●◦–\-*]\s)|\n(?=\s*(?:§|\d{1,3}[.)]\s)))/gu))
      cut(match.index+match[0].length);
    cut(text.length);
    return {page,text,spans,lines};
  });
  // A long document stays intact on the device. When the numbered text
  // itself exceeds the provider allowance, choose blocks rather than single
  // sentences, so nearby definitions and exceptions travel together.
  const payload={pages:indexed.map(({page,lines})=>({page,lines})),question:input.question};
  if(Buffer.byteLength(JSON.stringify(payload))>425000){
    partial=true;
    const words=new Set(input.question.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)??[]);
    const blocks:{start:number;end:number;bytes:number;score:number;page:typeof indexed[number]}[]=[];
    for(const page of indexed){
      let start=1,bytes=0,score=0;
      for(let i=1;i<=page.spans.length;i++){
        const line=page.lines[i];
        bytes+=Buffer.byteLength(JSON.stringify(line))+12;
        if(words.size)for(const word of line.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)??[])
          if(words.has(word))score+=Math.min(15,word.length)**2;
        if(bytes>=4100||i===page.spans.length){
          blocks.push({page,start,end:i,bytes,score});
          start=i+1;bytes=0;score=0;
        }
      }
    }
    // Always cover the span of the text. Devote the remainder to the
    // strongest matches when a particular question was supplied.
    const chosen=new Set<typeof blocks[number]>();
    let remaining=390000;
    const include=(b:typeof blocks[number])=>{
      if(!chosen.has(b)&&b.bytes<=remaining){chosen.add(b);remaining-=b.bytes;}
    };
    const count=Math.min(blocks.length,words.size?22:95);
    for(let i=0;i<count;i++)include(blocks[Math.round(i*(blocks.length-1)/Math.max(count-1,1))]);
    for(const b of [...blocks].sort((a,b)=>b.score-a.score))include(b);
    for(const b of blocks)if(!chosen.has(b))for(let i=b.start;i<=b.end;i++)delete b.page.lines[i];
    payload.pages=payload.pages.filter(p=>Object.keys(p.lines).length);
  }
  return {
    payload,partial,
    restore(page:number,reference:string,pages=payload.pages){
      const match=/^#?(\d{1,6})(?:\s*[-–]\s*#?(\d{1,6}))?$/.exec(reference);
      if(!match){
        // Legacy literal citations are allowed for direct readings. Focused
        // readings can reference only lines included in this particular topic.
        if(!partial&&pages===payload.pages)return reference;
        throw Error("Expected a line number");
      }
      const source=indexed.find(p=>p.page===page);
      const first=Number(match[1]),last=Number(match[2]??first);
      if(!source||first<1||last<first||last>source.spans.length)throw Error("Invalid source position");
      const sent=pages.find(p=>p.page===page)?.lines;
      for(let i=first;i<=last;i++)if(!sent?.[i])throw Error("Unsent source position");
      const quote=source.text.slice(source.spans[first-1].start,source.spans[last-1].end);
      if(quote.length>limits.quote)throw Error("Passage too long");
      return quote;
    }
  };
}
