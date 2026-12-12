import { expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { auditLean } from "../scripts/lean.ts";
import { checkerInput, policyModel, type PolicyModel, type Clause } from "../server/shared/policy.ts";

function rule(when:number[], then:number, kind:Clause["kind"]="rule") {
  return { when, then, kind, page:1, quote:"A source clause." };
}

const doc:PolicyModel={
  facts:["Final decision","Confidential reason","Consent given"],
  outcomes:["Send notice","Include reason"],
  rules:[rule([1],4),rule([4],5),rule([2,-3],-5),rule([-1],-4),rule([5],4,"scope")],
  given:[],ask:0,unresolved:[]
};

test("Lean evaluates implications, negative exceptions, choice constraints and exclusions under the same semantics",()=>{
  const source=readFileSync("formal/reason/Logic.lean","utf8");
  auditLean(source);
  const checks=`
open Asterisk
def notify : Rule := ⟨1, [1,-2], 3, false⟩
def limitChoice : Rule := ⟨2, [4], 3, true⟩
def p : Policy := ⟨2,2,[notify,limitChoice],[],0⟩
example : applies 1 notify = true := by decide
example : accepts 1 notify = false := by decide
example : accepts 3 notify = true := by decide
example : accepts 5 notify = true := by decide
example : choices p 1 = [1,5,13] := by decide
example : choices ({ p with given := [-1] } : Policy) 1 = [] := by decide
example : choices ({ p with given := [4] } : Policy) 3 = [15] := by decide
example : choices ({ p with given := [4,-3] } : Policy) 2 = [] := by decide
example : allGood p 1 = [5,13] := by decide
example : allGood p 3 = [3,7,15] := by decide
example : holds 1 (-1) = false := by decide
example : holds 0 (-1) = true := by decide
-- Privacy: forbid a disclosure without consent, no obligation when consent exists.
def privacy : Policy := ⟨1,1,[⟨1,[-1],-2,false⟩],[],0⟩
example : allGood privacy 0 = [0] := by decide
example : allGood privacy 1 = [1,3] := by decide
-- Refund: an eligible purchase triggers payment, a reversed one forbids it.
def payment : Policy := ⟨2,1,[⟨1,[1],3,false⟩,⟨2,[2],-3,false⟩],[],0⟩
example : allGood payment 3 = [] := by decide
example : allGood payment 1 = [5] := by decide
`;
  const output=execFileSync("lean",["--stdin"],{input:source+"\n"+checks,encoding:"utf8",windowsHide:true,timeout:30000});
  expect(output).not.toMatch(/warning|sorryAx|error:/i);
});

test("rules compile to numbered predicates with no text, file names or domain assumptions",()=>{
  expect(checkerInput(doc)).toEqual({
    facts:3, outcomes:2, given:[], ask:0,
    rules:doc.rules.map(({when,then,kind},i)=>({id:i+1,when,then,scope:kind==="scope"}))
  });
  expect(checkerInput({...doc, facts:["A","B","C"], outcomes:["X","Y"]})).toEqual(checkerInput(doc));
});

test("the checker never receives unsupported clauses, ambiguous names, unbound indices or contradictory premises",()=>{
  for (const patch of [
    {rules:[]}, {rules:[rule([1,-1],2)]}, {rules:[rule([1,1],3)]}, {rules:[rule([],0)]},
    {rules:[rule([2],6)]}, {rules:[rule([0],2)]}, {rules:[rule([1],2,"scope")]},
    {outcomes:["a"," A "]}, {facts:["Consent","send notice","Fact"]}, {given:[1,-1]},
    {ask:-6}, {facts:Array.from({length:13},(_,i)=>"C"+i)}, {rules:[{...rule([1],2),code:"test"}]}
  ]) expect(policyModel.safeParse({...doc,...patch}).success).toBe(false);
  expect(()=>checkerInput({...doc,unresolved:["Unclear exception"]})).toThrow();
  expect(checkerInput({...doc,ask:-4,given:[2]})).toMatchObject({ask:-4,given:[2]});
});
