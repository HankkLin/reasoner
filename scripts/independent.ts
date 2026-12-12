// Reproducible selection from two independently authored public datasets.
// Only the anonymous text and question ever enter the application.
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";

export const hash=(value:string|Buffer)=>createHash("sha256").update(value).digest("hex");
export const sampleSeed="asterisk-general-public-20261212-v1";
export type Case={domain:string;ref:string;source:string;question:string;expected:"yes"|"no"|"conflict"|"clear"};
export const inputs=({source,question}:Case)=>({source,question});
const order=(row:Case)=>hash(sampleSeed+row.ref+row.source);
const normalize=(s:string)=>s.toLowerCase().replace(/[^\p{L}\d]/gu,"");
const permitted=(s:string)=>!/(?:\b(?:weapons?|shooting|explosive|gun|rifles?|firearms?|ammunition|weapons? systems?|pathogens?|bombs?|munition|terrorism|torture|self.harm|suicide|biological agents?|malware|exploit|phishing)\b|\S+@\S+\.\S+|\d{3}-\d{2}-\d{4}|\b\d{10,}\b)/i.test(s);

export function rows(csv:string){
  const result:string[][]=[];
  let row:string[]=[],field="",quoted=false;
  for(let i=0;i<csv.length;i++){
    const c=csv[i];
    if(c==='"'){
      if(quoted&&csv[i+1]==='"'){field+='"';i++;}else quoted=!quoted;
    }else if(!quoted&&c===";"){row.push(field);field="";}
    else if(!quoted&&c==="\n"){row.push(field);result.push(row);row=[];field="";}
    else if(c!=="\r")field+=c;
  }
  if(quoted)throw Error("Truncated data");
  if(row.length||field)result.push([...row,field]);
  return result;
}

const domains=[
  ["housing",/gov\.uk\/housing-benefit/],
  ["work",/minimum-wage|paternity-pay|working-tax-credit/],
  ["education",/student|abstudy|learner|bursary|tier-4/],
  ["international benefits",/claim-benefits-abroad|national-insurance-if|tax-credits-if-moving/],
  ["US programs",/benefits\.gov/]
] as const;

const additionalDomains=[
  ["residency",/uscis\.gov\/greencard\/eligibility-categories/],
  ["vehicles",/dmv\.org\/nh-new-hampshire\/safety-laws/],
  ["tax credit appeals",/gov\.uk\/tax-credits-appeals-complaints/],
  ["business accounting",/irs\.gov\/businesses\/small-businesses|gov\.uk\/vat-/],
  ["personal income",/gov\.uk\/(?:income-tax-rates|new-state-pension|tax-foreign-income)/]
] as const;

function corpus(folder:string){
  const checked=(file:string,fingerprint:string)=>{
    const raw=readFileSync(join(folder,file));
    if(hash(raw)!==fingerprint)throw Error("Unexpected dataset "+file);
    return raw.toString("utf8");
  };
  const data=JSON.parse(checked("sharc_test.json","eeef242e769576c9fb1f66063cebffe20d593a846c214430da8d9178e41a604e"));
  const entries:Case[]=[];
  for(const r of data){
    const expected=r.answer.trim().toLowerCase();
    if(!["yes","no"].includes(expected)||r.history.length||!r.scenario||r.snippet.length>5000||
      (r.question+r.scenario).length>=750)continue;
    const domain=[...domains,...additionalDomains].find(([,re])=>re.test(r.source_url))?.[0];
    if(!domain)continue;
    entries.push({domain,ref:r.utterance_id,expected,source:r.snippet,question:r.scenario+"\n"+r.question});
  }
  const table=rows(checked("regulations.csv","2431cf47142640090104f27c9c4b722c0ce86c537d6e5e4e9099e3d0795eb85f"));
  if(table.length!==4017||table[0].slice(3).join()!=="gold_label,sentence1,sentence2")throw Error("Unexpected table");
  for(const [ref,,,label,first,second] of table.slice(1)){
    if(label!=="contradiction"&&label!=="neutral")continue;
    if(!first?.trim()||!second?.trim()||normalize(first)===normalize(second))continue;
    entries.push({domain:"regulation",ref,source:first+"\n\n"+second,question:"",expected:label==="contradiction"?"conflict":"clear"});
  }
  return entries.filter(e=>permitted(e.source+" "+e.question));
}

export function select(entries:Case[],quotas=[3,3,2],scans=10,additional=0){
  const groups=quotas.map(perClass=>({topics:domains.map(([d])=>d) as string[],perClass}));
  if(additional)groups.push({topics:additionalDomains.map(([d])=>d),perClass:additional});
  const used=new Set<string>();
  const words:Set<string>[]=[];
  const sorted=entries.map(e=>({e,key:order(e)})).sort((a,b)=>a.key.localeCompare(b.key));
  const panelsOut:Case[][]=[];
  for(const {topics,perClass} of groups){
    const batch:Case[]=[];
    for(const domain of [...topics,"regulation"]){
      const scan=domain==="regulation";
      for(const expected of scan?["conflict","clear"]:["yes","no"]){
        let need=scan?scans:perClass;
        for(const {e} of sorted){
          if(!need)break;
          if(e.expected!==expected||e.domain!==domain)continue;
          const parts=(scan?e.source.split("\n\n"):[e.source]).map(normalize);
          if(parts.some(s=>used.has(s)))continue;
          const tokens=new Set(e.source.toLowerCase().match(/[\p{L}\d]+/gu)??[]);
          const similar=words.some(prev=>{
            if(Math.min(prev.size,tokens.size)<.9*Math.max(prev.size,tokens.size))return false;
            let intersection=0;
            for(const t of tokens)if(prev.has(t))intersection++;
            return intersection/(prev.size+tokens.size-intersection)>.9;
          });
          if(similar)continue;
          parts.forEach(p=>used.add(p));
          words.push(tokens);batch.push(e);need--;
        }
        if(need)throw Error("Insufficient distinct items in "+domain+" "+expected);
      }
    }
    panelsOut.push(batch.sort((a,b)=>order(a).localeCompare(order(b))));
  }
  return panelsOut;
}
export const panels=(folder:string)=>select(corpus(folder),[3,3,2],10,3);
