import {analyzeDegree, type DegreePlan, type DegreeResult} from "../server/graduation.ts";

export type Alternative = {
  change:{credit:string} | {capacity:number};
  label:string;
  plan:DegreePlan;
  result:DegreeResult;
};

// Change exactly one fact or constraint. Once every unfinished course fits
// in one term, a higher load cannot change any feasible assignment.
export function alternatives(plan:DegreePlan): Alternative[] {
  if(analyzeDegree(plan).verdict!=="Conflict") return [];
  const courses=plan.facts.courses;
  const needed=courses.filter(c=>!c.completed);
  const rows:Alternative[]=[];
  for (let capacity=plan.rules.capacity+1; capacity<=needed.length; capacity++) {
    const candidate={...plan,rules:{...plan.rules,capacity}};
    rows.push({change:{capacity},label:capacity+(capacity===1?" course":" courses")+" per term",
      plan:candidate,result:analyzeDegree(candidate)});
  }
  for (const requirement of needed) {
    const candidate={...plan,facts:{...plan.facts,
      courses:courses.map(c=>c.id===requirement.id?{...c,completed:true}:c)}};
    rows.push({change:{credit:requirement.id},label:requirement.name+" already complete",
      plan:candidate,result:analyzeDegree(candidate)});
  }
  return rows;
}
