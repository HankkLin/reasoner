import type { PracticeCase } from "./practice.ts";
import { useId, useState, type FormEvent } from "react";
import type { DegreePlan, DegreeResult, Requirement } from "../server/graduation.ts";
import { Dialog, DialogTrigger, Icon, Mark, Interrupted } from "./Controls.tsx";
import { normalizeLabel, validLabel } from "../server/shared/labels.ts";
import { ScheduleChoices } from "./ScheduleChoices.tsx";
import { useScenario } from "./useScenario.ts";
import { Sentence } from "./Sentence.tsx";
import "./planner.css";

const terms: DegreePlan["facts"]["terms"] = Array.from({length:6}, (_, i) => ({
  season: i % 2 ? "Fall" : "Spring", year: 2027 + Math.floor(i/2)
}));
const term = (index: number) => terms[index].season + " " + terms[index].year;
const deadline = (index: number) => (terms[index].season === "Spring" ? "May " : "December ") + terms[index].year;

const initial: DegreePlan = {
  domain: "graduation", confirmed: true, assumptions: ["strict-prerequisites", "listed-offerings"],
  provenance: {source:"local"}, rules: {target:0, capacity:2},
  facts: { terms, courses: [
    { id:"foundations", name:"Foundations", offered:[1,3,5], requires:[], completed:false },
    { id:"capstone", name:"Capstone", offered:[0,2,4], requires:["foundations"], completed:false }
  ] }
};

function CourseEditor({ id, courses, save, close }: {
  id: string; courses: Requirement[]; save: (changes: Requirement[]) => void; close: () => void
}) {
  const existing = courses.find(c => c.id === id);
  const [known, setKnown] = useState(existing?.offered !== null);
  const [name, setName] = useState(existing?.name ?? "");
  const [offered, setOffered] = useState(existing?.offered ?? []);
  const hint = useId();
  const label = normalizeLabel(name).replace(/^ +| +$/g,"");
  const duplicate = courses.some(c => c.id !== id && c.name.toLowerCase() === label.toLowerCase());
  const issue = label.length > 64 ? "Use up to 64 characters. Your full entry is still here."
    : label && !validLabel(label) ? "Remove hidden characters and line breaks from the name."
    : duplicate ? "Give each course a distinct name." : "";
  const valid = !!label && !issue;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!valid) return;
    const data = new FormData(e.currentTarget);
    const next = { id, name:label, completed:data.has("completed"),
      offered:known ? [...offered].sort((a,b)=>a-b) : null, requires:data.getAll("prerequisite").map(String) };
    save(existing ? courses.map(c => c.id === id ? next : c) : [...courses, next]);
  }
  const dependents = courses.filter(c => c.requires.includes(id)).map(c => c.name);
  return <Dialog title={existing ? "Edit course" : "Add course"} close={close}>
    <form className="course-form" onSubmit={submit}>
      <label>Course name<input required spellCheck={false} autoComplete="off" value={name}
        aria-invalid={!!issue} aria-describedby={issue ? hint : undefined} onChange={e => setName(e.target.value)}/></label>
      {issue && <p id={hint} role="alert">{issue}</p>}
      <label className="tick"><input type="checkbox" name="completed" defaultChecked={existing?.completed}/>Already complete</label>
      <fieldset><legend>Offering terms</legend>
        <label className="tick"><input type="checkbox" checked={known} onChange={e=>setKnown(e.target.checked)}/>Availability known</label>
        {known && <div className="slots">{terms.map((_, i) => <label key={i} className="tick">
          <input aria-label={"Offered " + term(i)} type="checkbox" checked={offered.includes(i)} onChange={e =>
            setOffered(e.target.checked ? [...offered, i] : offered.filter(t => t !== i))} />{term(i)}
        </label>)}</div>}
        {known && !offered.length && <small>No terms selected means the course is unavailable in this window.</small>}
      </fieldset>
      {courses.some(c => c.id !== id) && <fieldset><legend>Complete first</legend>
        {courses.filter(c => c.id !== id).map(c => <label key={c.id} className="tick">
          <input type="checkbox" name="prerequisite" aria-label={"Requires " + c.name} value={c.id}
            defaultChecked={existing?.requires.includes(c.id)}/>{c.name}
        </label>)}
      </fieldset>}
      {!!dependents.length && <small>Removing this course also removes it as a prerequisite for {dependents.join(", ")}.</small>}
      <div className="actions">
        <button className="primary" disabled={!valid}>Save course</button>
        {existing && courses.length > 1 && <button type="button" onClick={() => save(courses.filter(c => c.id !== id)
          .map(c => ({ ...c, requires:c.requires.filter(r => r !== id) })))}>Remove course</button>}
      </div>
    </form>
  </Dialog>;
}

function Schedule({ result, plan, compare }: { result: DegreeResult; plan: DegreePlan; compare:()=>void }) {
  const [show, setShow] = useState(false);
  const { verdict, earliest } = result;
  const courseName = (id: string) => plan.facts.courses.find(c => c.id === id)?.name;
  return <section className={"workspace decision " + verdict} aria-live="polite">
    <div className="decision-head"><span className="eyebrow">Earliest finish</span><span data-verdict>{verdict}</span></div>
    {earliest === null ? <h2>{verdict === "Unknown" ? "More details needed" : "No schedule in range"}</h2>
      : <h2 data-earliest>{earliest === -1 ? "Already complete" : term(earliest)}</h2>}
    <p data-blocker>{result.explanation}</p>
    {earliest !== null && earliest >= 0 && <ol className="schedule" aria-label="Earliest schedule">
      {result.schedule.map((group,i) => i > earliest ? null : <li key={i} className={i === plan.rules.target ? "deadline" : ""}>
        <span>{term(i)}{i === plan.rules.target && <small>Target</small>}</span>
        <strong>{group.length ? group.map(courseName).join(", ") : "No courses"}</strong>
      </li>)}
    </ol>}
    <div className="plan-actions">
      <DialogTrigger className="hint" onClick={() => setShow(true)}><Mark size={18}/>Why this date</DialogTrigger>
      {verdict==="Conflict" && <DialogTrigger className="secondary" onClick={compare}>Compare schedules</DialogTrigger>}
    </div>
    {show && <Dialog title="Schedule evidence" close={() => setShow(false)}>
      <p>{result.evidence}</p>
      <p>Prerequisites must finish in an earlier term. Completed courses use no future seats.</p>
      <p>{result.visited} search states · Up to {plan.rules.capacity} courses per term.</p>
      <p className="caption">This local plan does not include waitlists, transfer approval or other school requirements.</p>
    </Dialog>}
  </section>;
}

export function Graduation({practice}:{practice?:PracticeCase}) {
  const {current, result, error, update, reset, canUndo, undo, retry, answerRef, prompt} = useScenario<DegreePlan, DegreeResult>(initial,practice);
  const [editing, setEditing] = useState<string>();
  const [comparing, setComparing] = useState(false);
  const { rules, facts } = current;
  const change = (courses: Requirement[]) => update({ ...current, facts: { ...facts, courses } });
  return <>
    <div className="stage-heading planner-heading">
      <div>
        <span className="eyebrow"><span className="number">02</span>Graduation · Local example</span>
        <h1>{prompt ? "When can I graduate?" : `Can I graduate by ${deadline(rules.target)}?`}</h1>
      </div>
      <div className="actions">
        <Sentence plan={current} practice={prompt} apply={next=>{
          if(next.domain!=="graduation") return;
          update(next);
          requestAnimationFrame(()=>answerRef.current?.focus());
        }}/>
        <button disabled={!canUndo} onClick={undo}>Undo</button>
        <button className="secondary" onClick={reset}><Icon name="reset" size={16}/>Reset</button>
      </div>
    </div>
    <div className="planner" hidden={!!prompt}>
      <section className="workspace planning">
        <div className="plan-controls">
          <label>Target term<select value={rules.target} onChange={e =>
            update({...current,rules:{...rules, target:+e.target.value}})}>
            {terms.map((_,i) => <option key={i} value={i}>{term(i)}</option>)}
          </select></label>
          <label>Courses per term<select value={rules.capacity} onChange={e =>
            update({...current,rules:{...rules, capacity:+e.target.value}})}>
            {Array.from({length:8},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}
          </select></label>
        </div>
        <div className="strip"><h2>Requirements</h2><DialogTrigger className="secondary" disabled={facts.courses.length >= 8}
          onClick={() => setEditing(crypto.randomUUID().slice(0,16))}>Add course</DialogTrigger></div>
        {facts.courses.map(c => <div className="course-row" key={c.id}>
          <div>
            <label className="tick"><input type="checkbox" aria-label={c.name + " complete"} checked={c.completed}
              onChange={e => change(facts.courses.map(x => x.id === c.id ? {...x, completed:e.target.checked} : x))}/>
              {c.name}</label>
            <small>{c.completed ? "Already complete" : !c.offered ? "Availability unknown" :
              !c.offered.length ? "No offerings" : c.offered.map(term).join(" · ")}</small>
            {!!c.requires.length && !c.completed && <small>After {c.requires.map(id=>facts.courses.find(x=>x.id===id)?.name).join(", ")}</small>}
          </div>
          <DialogTrigger aria-label={"Edit " + c.name} onClick={()=>setEditing(c.id)}>Edit</DialogTrigger>
        </div>)}
        <p className="caption">Check a course to count it as completed. Edit it to change prerequisites or offerings.</p>
      </section>
      <div data-answer tabIndex={-1} ref={answerRef}>
        {result ? <Schedule result={result} plan={current} compare={()=>setComparing(true)}/> : error ? <Interrupted error={error} retry={retry}/>
          : <p role="status">Checking schedules…</p>}
      </div>
    </div>
    {comparing && result && <ScheduleChoices plan={current} original={result} close={()=>setComparing(false)}
      apply={next=>{
        setComparing(false);
        update(next);
        requestAnimationFrame(()=>answerRef.current?.focus());
      }}/>}
    {editing && <CourseEditor id={editing} courses={facts.courses} close={()=>setEditing(undefined)}
      save={changes => { change(changes); setEditing(undefined); }}/>}
  </>;
}
