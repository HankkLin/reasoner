import {useMemo} from "react";
import type {PolicyModel} from "../server/shared/policy.ts";
import type {Receipt} from "../server/shared/evidence.ts";
import {Icon,Mark} from "./Controls.tsx";
import {StepCitation,type PassageSelection} from "./SourcePassages.tsx";
import {reasoning,type Argument} from "./reasoning.ts";
import "./reasoning.css";

type Checked={model:PolicyModel;receipt:Receipt};
type Props=Checked & {
  selection:PassageSelection;
  panel:boolean;
  pages?:{page:number;text:string}[];
  original?:Checked;
  incomplete:boolean;
};

// Rule numbers can shift after editing. Compare the deductions and the source
// text they use, so a renumbered passage alone never looks like a change.
function identity(step:Argument["steps"][number],m:PolicyModel){
  return JSON.stringify([step.title,step.body,step.calculation,step.ids.map(id=>m.rules[id-1])]);
}

export function ReasoningChain({model,receipt,selection,pages,panel,original,incomplete}:Props){
  const {steps,conclusion,choices,observations}=useMemo(()=>reasoning(model,receipt,original),[model,receipt,original]);
  const baseline=useMemo(()=>{
    if(!original)return;
    const before=reasoning(original.model,original.receipt);
    return {steps:new Set(before.steps.map(s=>identity(s,original.model))),conclusion:before.conclusion};
  },[original]);
  function citations(ids:number[]){
    const sources=new Map<string,number>();
    for(const id of ids){
      const r=model.rules[id-1];
      sources.set(r.page+"\n"+r.quote,id);
    }
    return [...sources.values()].map(id=><StepCitation key={id} id={id} panel={panel} pages={pages} selection={selection}/>);
  }
  const changed=baseline&&baseline.conclusion!==conclusion;
  const open=steps.at(-1)?.kind==="gap";
  return <div className="reasoning">
    {incomplete&&<p>These steps cover the extracted rules only. The link to your question could not be verified.</p>}
    <ol className="reason-chain" role="list" data-reasoning-chain="" aria-label="Reasoning">
      {steps.map((step,i)=>{
        const affected=baseline&&!baseline.steps.has(identity(step,model));
        return <li data-reasoning-step="" data-kind={step.kind} data-changed={affected||undefined} key={i}>
          <span className="reason-marker" aria-hidden="true">{step.kind==="gap"?"?":i+1}</span>
          <strong>{step.title}</strong>
          {affected&&<small className="reason-changed">Changed</small>}
          {step.body&&<p>{step.body}</p>}
          {step.calculation&&<div className="reason-comparison">{step.calculation.map(line=><span key={line}>{line}</span>)}</div>}
          {step.kind==="fact"&&panel&&receipt.answer.verdict!=="conflict"&&<small className="reason-origin">
            {original?"From the changed conditions":"From your question"}
          </small>}
          {step.ids.length>0&&<div className="reason-cites">{citations(step.ids)}</div>}
        </li>;
      })}
      <li data-kind="conclusion" data-changed={changed||undefined}>
        <span className="reason-marker" aria-hidden="true"><Mark size={20}/></span>
        <strong>{incomplete?"For these rules only":open?"What we know":choices?"The conflict":"Therefore"}</strong>
        {changed&&<small className="reason-changed">Changed</small>}
        <p>{conclusion}</p>
        <small className="reason-checked"><Icon name="check" size={16}/>Checked by Lean</small>
      </li>
    </ol>
    {choices&&<>
      {choices.length<receipt.answer.choices&&<p>Showing {choices.length} examples of the {receipt.answer.choices} responses checked.</p>}
      <table data-conflict-choices="" aria-label="Why each response fails in the first situation">
        <thead><tr><th scope="col">Possible action</th><th scope="col">Consequence</th></tr></thead>
        <tbody>{choices.map(({action,ids},i)=><tr key={i}><th scope="row">{action}</th>
          <td>Violates {citations(ids)}</td></tr>)}</tbody>
      </table>
    </>}
    {observations?.some(group=>group.length>0)&&<div data-observations="">
      <strong>What would settle this?</strong>
      {observations.map((group,i)=>group.length>0&&<div key={i}>
        <p>{group.length===1?"This condition":"Any one of these conditions"} is enough for a <b>{i?"no":"yes"}</b> answer.</p>
        <ul>{group.map(text=><li key={text}>{text}</li>)}</ul>
      </div>)}
    </div>}
  </div>;
}
