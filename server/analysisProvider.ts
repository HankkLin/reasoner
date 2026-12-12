import type {Provider} from "./translate.ts";
import type {Meter} from "./shared/documentAnswer.ts";

// Standard rates per million tokens. Count cache hits as ordinary input
// and reserve for every UTF-8 byte plus an allowance for API framing.
const rates={
  "gpt-6.2-sol":[2,10],
  "gpt-6.1-terra":[1,5],
  "gpt-6-luna":[0.10,0.50]
} as const;
type Model=keyof typeof rates;
const charge=(model:Model,input:number,output:number)=>{
  const [read,write]=rates[model];
  return Math.ceil(input*read+output*write);
};
const cap=100_000;
export const explanationSettings={model:"gpt-6.1-terra",reasoning:{effort:"low"},max_output_tokens:1500};
export function translationSettings(input:string,retry=false,secondary=false){
  const bytes=Buffer.byteLength(input);
  if(bytes<(secondary?7000:13500)&&!retry)return {model:"gpt-6.2-sol",reasoning:{effort:"low"},max_output_tokens:3300};
  if(bytes<(secondary?32000:49000)&&(!retry||bytes<28000))return {model:"gpt-6.1-terra",reasoning:{effort:"low"},max_output_tokens:4300};
  return {model:"gpt-6-luna",reasoning:{effort:retry?"low":"medium"},max_output_tokens:6200};
}
export function meteredProvider(send:Provider) {
  const usage:Meter[]=[];
  let spent=0;
  const request:Provider=async(url,init)=>{
    const body=String(init.body);
    const parsed=JSON.parse(body);
    if(url!=="https://api.openai.com/v1/responses"||!Object.hasOwn(rates,parsed.model)||parsed.tools||parsed.store!==false||
      !Number.isInteger(parsed.max_output_tokens)||parsed.max_output_tokens<=0||parsed.max_output_tokens>6500)throw Error("Unsupported request");
    const model:Model=parsed.model;
    const reserve=charge(model,Buffer.byteLength(body)+3000,parsed.max_output_tokens);
    const signal=init.signal;
    signal?.throwIfAborted();
    if(spent+reserve>cap)return new Response(null,{status:413});
    spent+=reserve;
    const response=await send(url,init);
    if(response.ok){
      const raw=await response.clone().json();
      const {input_tokens:input,output_tokens:output}=raw.usage??{};
      if(Number.isSafeInteger(input)&&input>=0&&Number.isSafeInteger(output)&&output>=0){
        const microUsd=charge(model,input,output);
        spent+=microUsd-reserve;
        usage.push({model,input,output,microUsd});
      }
    }
    return response;
  };
  return {request,usage};
}

// Run a single provider stage at a time per analysis, including topics. Bound
// concurrent requests independently of the number of analyses in an hour.
export function withCapacity<T extends unknown[]>(run:(...args:T)=>Promise<Response>){
  const queue:(()=>void)[]=[];
  let active=0;
  return async(...args:T)=>{
    if(active>=2){
      if(queue.length>=6)return Response.json({error:"Several documents are being checked. Try again shortly."},{status:429});
      await new Promise<void>(resolve=>queue.push(resolve));
    }else active++;
    try{return await run(...args);}
    finally{
      const next=queue.shift();
      if(next)next();else active--;
    }
  };
}
