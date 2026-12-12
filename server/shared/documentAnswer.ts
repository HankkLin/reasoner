import type {Receipt,Report} from "./evidence.ts";
import type {PolicyModel} from "./policy.ts";

export type Explanation={
  text:string;
  sources:number[];
};
export type Meter={model:string;input:number;output:number;microUsd:number};
export type DocumentAnswer={
  topic?:string;
  others?:DocumentAnswer[];
  unchecked?:string[];
  task?:"decision"|"criteria"|"scan"|"explain";
  partial?:boolean;
  expanded?:boolean;
  model:PolicyModel;
  receipt:Receipt;
  explanation:Explanation|null;
  assumptions:string[];
  uncited:number[];
  usage:Meter[];
};
export const verdicts:Record<Report["verdict"],string>={
  yes:"Yes",no:"No",conflict:"Conflict",undetermined:"Not determined",conditional:"It depends",
  clear:"No conflict found",impossible:"Impossible starting point"
};
export const isScan=(question:string)=>/^(?:(?:please\s+)?(?:find|look for|detect|scan for|check for|identify|show)(?:\s+any)?(?:\s+(?:logical|logic|policy|internal))?\s+(?:errors?|contradictions?|inconsistencies|conflicts?)[.?!]*)?$/i.test(question.trim());
