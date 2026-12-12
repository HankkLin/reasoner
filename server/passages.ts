import {limits} from "./shared/policy.ts";
import type {Selection} from "./shared/translation.ts";

// Keep offsets on the server. The provider can refer to a passage by number
// without copying its wording back or joining separate pages into one quote.
type Span={start:number;end:number};
export function indexPassages(input:Selection){
  const indexed=input.pages.map(({page,text})=>{
    const spans:Span[]=[];
    const lines:Record<string,string>={};
    function add(a:number,b:number){
      while(a<b&&/\s/u.test(text[a]))a++;
      while(b>a&&/\s/u.test(text[b-1]))b--;
      if(a>=b)return;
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
  return {
    payload:{pages:indexed.map(({page,lines})=>({page,lines})),question:input.question},
    restore(page:number,reference:string){
      const match=/^#?(\d{1,6})(?:\s*[-–]\s*#?(\d{1,6}))?$/.exec(reference);
      if(!match)return reference; // exact text is still validated by readProposal
      const source=indexed.find(p=>p.page===page);
      const first=Number(match[1]),last=Number(match[2]??first);
      if(!source||first<1||last<first||last>source.spans.length)throw Error("Invalid source position");
      const quote=source.text.slice(source.spans[first-1].start,source.spans[last-1].end);
      if(quote.length>limits.quote)throw Error("Passage too long");
      return quote;
    }
  };
}
