import {expect,test} from "vitest";
import {createTranslator,type Provider} from "../server/translate.ts";
import {readProposal} from "../server/shared/translation.ts";

const selected={pages:[{page:2,text:"A pass is required to enter.\nVisitors without a pass must stay outside."}],
  question:"Can a visitor without a pass enter?"};
const body={...selected,consent:"send-selected-text"};
const draft={
  facts:[{id:"pass",label:"The visitor has a pass"}],
  outcomes:[{id:"entry",label:"The visitor may enter"}],
  rules:[{when:["!pass"],then:"!entry",kind:"rule",page:2,quote:"Visitors without a pass must stay outside."}],
  given:["!pass"],ask:"entry",assumptions:["One visitor at the entrance."],unresolved:[]
};
const providerResult=(data:unknown)=>Response.json({status:"completed",
  output:[{type:"reasoning"},{type:"message",content:[{type:"output_text",text:JSON.stringify(data)}]}]});
const dummy="fixture-secret-only";
const config=(send:Provider)=>createTranslator({key:async()=>dummy,send});
const request=(data:unknown=body,contentType="application/json")=>new Request("http://localhost/api/translate",{
  method:"POST",headers:{"content-type":contentType},body:JSON.stringify(data)
});

test("one explicit, text-only translation with no tools or model-supplied verdict, no API secrets returned",async()=>{
  let calls=0;
  const translate=config(async(url,init)=>{
    calls++;
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer "+dummy);
    const payload=JSON.parse(String(init.body));
    expect(payload).toMatchObject({store:false,text:{format:{type:"json_schema",strict:true}},model:"gpt-6.2-sol"});
    expect(payload.tools).toBeUndefined();
    const forwarded=JSON.parse(payload.input);
    expect(forwarded.question).toBe(selected.question);
    expect(Object.values(forwarded.pages[0].lines)).toEqual(["A pass is required to enter.","Visitors without a pass must stay outside."]);
    expect(payload.text.format.schema.properties.verdict).toBeUndefined();
    for(const kind of ["facts","outcomes","measures","fields","ranges"]){
      const pattern=new RegExp(payload.text.format.schema.properties[kind].items.properties.label.pattern);
      expect(pattern.test("x".repeat(92)),kind).toBe(true);
      expect(pattern.test("x".repeat(93)),kind).toBe(false);
    }
    const cuts=payload.text.format.schema.properties.measures.items.properties.cuts.items;
    const activity=payload.text.format.schema.properties.actions.items;
    expect(activity.required).toEqual(["required","occurs","allowed"]);
    expect(activity.properties.required.type).toBe("string");
    expect(Object.keys(cuts.properties)).toEqual(cuts.required);
    expect(cuts.properties.minimum.type).toBe("integer");
    const refs=new RegExp(payload.text.format.schema.properties.rules.items.properties.quote.pattern);
    expect(refs.test("1-3")).toBe(true);
    expect(refs.test("1. Text stitched from two places")).toBe(false);
    return providerResult(draft);
  });
  const response=await translate(request());
  expect(response.status).toBe(200);
  const contract=await response.json();
  expect(contract.proposal).toEqual(draft);
  expect(JSON.stringify(contract)).not.toContain(dummy);
  expect(readProposal(selected,contract.proposal).model).toMatchObject({ask:2,given:[-1],rules:[{when:[-1],then:-2}]});
  expect(calls).toBe(1);
});
test("numbered citations recover exact contiguous passages, never a different page or invented wording",async()=>{
  const answer=async(quote:string,page=2)=>{
    const translated=await config(async()=>providerResult({...draft,rules:[{...draft.rules[0],quote,page}]}))(request());
    return {status:translated.status,value:await translated.json()};
  };
  expect((await answer("2")).value.proposal.rules[0].quote).toBe(draft.rules[0].quote);
  expect((await answer("1-2")).value.proposal.rules[0].quote).toBe(selected.pages[0].text);
  for(const ref of ["0","1,2","2-1","2-4","A fake quote"])expect((await answer(ref)).status).toBe(422);
  expect((await answer("1",1)).status).toBe(422);
});
test("a missing provision can explain an incomplete check without inventing a rule",async()=>{
  const result=await config(async()=>providerResult({...draft,rules:[],unresolved:["This rule addresses entry only."]}))(request());
  expect(result.status).toBe(422);
  expect((await result.json()).error).toContain("addresses entry only");
});
test("no implicit contact, unselected metadata, excessive inputs, duplicate pages or incomplete credentials",async()=>{
  let calls=0;
  const send=async()=>{calls++;return providerResult(draft)};
  const translate=config(send);
  for(const invalid of [selected,{...body,consent:false},{...body,fileName:"private.pdf"},
    {...body,pages:[body.pages[0],body.pages[0]]},{...body,pages:[{page:1,text:"x".repeat(8*1024*1024+1)}]}])
    expect((await translate(request(invalid))).status).toBe(400);
  expect((await translate(request(body,"text/plain"))).status).toBe(400);
  const unavailable=createTranslator({key:async()=>"",send});
  expect((await unavailable(request())).status).toBe(503);
  expect(calls).toBe(0);
});
test("references, exact quotes, negation, starting assumptions and unsupported clauses are independently checked",async()=>{
  for(const bad of [
    {...draft,verdict:"yes"},{...draft,given:["entry"]},{...draft,ask:"unlisted"},{...draft,ask:"!!entry"},
    {...draft,rules:[{...draft.rules[0],quote:"Unattributed claim"}]},{...draft,rules:[{...draft.rules[0],page:1}]},
    {...draft,outcomes:draft.facts},{...draft,rules:[{...draft.rules[0],when:["!missing"]}]}
  ]) {
    expect(()=>readProposal(selected,bad)).toThrow();
    const translate=config(async()=>providerResult(bad));
    expect((await translate(request())).status).toBe(422);
  }
  const ambiguous=readProposal(selected,{...draft,unresolved:["Identify which visitor"]});
  expect(ambiguous.model.unresolved).toHaveLength(1);
  expect(()=>readProposal({...selected,question:""},draft)).toThrow();
});
test("rejected, refused, incomplete, timed-out and malformed provider responses are safe and never retried",async()=>{
  for(const fail of [
    ()=>new Response(dummy,{status:401}),()=>new Response(dummy,{status:429}),
    ()=>new Response("invalid"),()=>Response.json({status:"incomplete",output:[]}),
    ()=>Response.json({status:"completed",output:[{type:"message",content:[{type:"refusal",refusal:dummy}]}]}),
    ()=>{throw new DOMException(dummy,"TimeoutError")}
  ]){
    let calls=0;
    const response=await config(async()=>{calls++;return fail()})(request());
    expect(response.ok).toBe(false);
    expect(await response.text()).not.toContain(dummy);
    expect(calls).toBe(1);
  }
});
