import type {Provider} from "./translate.ts";
import {modelName} from "./shared/translation.ts";
import type {Meter} from "./shared/documentAnswer.ts";

// Standard GPT-5.4 mini rates in millionths of a dollar. Count cached input
// as ordinary input. Reserve for the complete serialized prompt plus framing.
const charge=(input:number,output:number)=>Math.ceil(input*0.75+output*4.5);
const cap=100_000;
export function meteredProvider(send:Provider) {
  const usage:Meter[]=[];
  let spent=0;
  const request:Provider=async(url,init)=>{
    const body=String(init.body);
    const parsed=JSON.parse(body);
    if(url!=="https://api.openai.com/v1/responses"||parsed.model!==modelName||parsed.tools||parsed.store!==false||
      !Number.isInteger(parsed.max_output_tokens)||parsed.max_output_tokens>6500)throw Error("Unsupported request");
    const reserve=charge(Buffer.byteLength(body)+3000,parsed.max_output_tokens);
    const signal=init.signal;
    signal?.throwIfAborted();
    if(spent+reserve>cap)return new Response(null,{status:413});
    spent+=reserve;
    const response=await send(url,init);
    if(response.ok){
      const raw=await response.clone().json();
      const {input_tokens:input,output_tokens:output}=raw.usage??{};
      if(Number.isSafeInteger(input)&&input>=0&&Number.isSafeInteger(output)&&output>=0){
        const microUsd=charge(input,output);
        spent+=microUsd-reserve;
        usage.push({input,output,microUsd});
      }
    }
    return response;
  };
  return {request,usage};
}

// One translation and then one explanation per active analysis. Bound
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
