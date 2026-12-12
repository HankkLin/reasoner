import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Membership, MembershipResult } from "../server/membership.ts";
import type { Interpretation } from "../server/language.ts";
import { competingLabels } from "../server/shared/questions.ts";
import { benefitList as benefits, consistentLabels } from "../server/shared/benefits.ts";
import { excerptQuestion, sourceNote, type Excerpt } from "./document.ts";
import { matchesReplay } from "./receipts.ts";
import { portable, post } from "./api.ts";
import { DialogTrigger, Icon, Mark } from "./Controls.tsx";
import { spellingPairs } from "./spelling.ts";
import { NameWarning, reviewNames, SpellingCheck } from "./NameWarning.tsx";
import { MissingList, RuleGuide } from "./RuleGuide.tsx";
import { PolicyText } from "./PolicyText.tsx";
import { Proposal, Reading, RuleIssue } from "./Reading.tsx";
import { Replay } from "./Replay.tsx";
import { Catalog, type Imported } from "./Catalog.tsx";
import "./replay.css";

export type MappingDraft = {
  written?: Interpretation["mappings"];
  question?: Interpretation["question"];
  focus?: string;
  target: string; lifetime: string; recurring: string; oneSource?: Imported; subSource?: Imported;
};

type Lists=Pick<MappingDraft,"lifetime"|"recurring"|"oneSource"|"subSource">;

export function MembershipReview({ draft, saved:initial, remember, back, excerpt, complete }: {
  draft: string; excerpt?:Excerpt; saved?: MappingDraft; remember:(edited?:MappingDraft)=>void; back: (mapping?: MappingDraft) => void
  complete:(text:string,source?:Excerpt)=>void;
}) {
  // Load a single snapshot on entry. Editing the draft must not start
  // another parse or replace a selection the creator just made.
  const [saved]=useState(initial);
  const [review, setReview] = useState<{ scenario: Membership; result: MembershipResult }>();
  const [parsed, setParsed] = useState<Interpretation>();
  const [expiry, setExpiry] = useState<Membership["rules"]["expiry"]>("associated");
  const [chosen,setChosen]=useState(false);
  const [focus, setFocus] = useState(excerpt?.focus ?? "");
  const [lifetime, setLifetime] = useState("");
  const [recurring, setRecurring] = useState("");
  const [reading, showReading] = useState(false);
  const [adding, addDetails]=useState<"fields"|"document">();
  const [previousLists,saveLists]=useState<Lists>();
  const [literal,acceptNames]=useState(false);
  const [separate,acceptDistinct]=useState(false);
  const [catalog, showCatalog] = useState(false);
  const [oneSource, setOneSource] = useState<Imported>();
  const [subSource, setSubSource] = useState<Imported>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [!!review]);

  useEffect(() => {
    let live = true;
    const request = post<Interpretation>("parse", { domain: "membership", text: draft });
    Promise.all([request, import("./localAnswer.ts")]).then(([data, checker]) => {
      if (!live) return;
      if (!checker.matchesReading("membership", draft, data)) {
        setError("The interpretation didn’t match the current proposal. Go back and review it again.");
        return;
      }
      setParsed(data);
      if (data.values.expiry) setExpiry(data.values.expiry);
      const fromText=data.mappings;
      const sameQuestion=saved?.question?.benefit===data.question?.benefit;
      const sameLists=JSON.stringify(saved?.written)===JSON.stringify(fromText);
      const samePlan=saved && saved.target===data.values.target && sameLists;
      const previous=samePlan && sameQuestion ? saved.focus : undefined;
      setFocus(previous ?? excerpt?.focus ?? data.question?.benefit ?? "");
      // A question added to the example must not inherit its sample facts.
      // Reopening the same question may restore even a partially entered list.
      if (samePlan && (fromText || sameQuestion)) {
        setLifetime(saved.lifetime);
        setRecurring(saved.recurring);
        setOneSource(saved.oneSource);
        setSubSource(saved.subSource);
      } else if (fromText) {
        setLifetime(fromText.lifetime.join(", "));
        setRecurring(fromText.recurring.join(", "));
      } else if (!excerpt && !data.question) {
        setLifetime("Course");
        setRecurring("Course, Chat");
      }
    }).catch(() => { if (live) setError("Couldn’t read your proposal. Go back and try again."); });
    return () => { live = false; };
  }, [draft,saved,excerpt]);

  const target = parsed?.values.target;
  const start=!excerpt && parsed?.needsRule;
  useEffect(()=>{
    if(!target || !parsed?.supported) return;
    const custom=oneSource || subSource || focus || lifetime!=="Course" || recurring!=="Course, Chat" ||
      parsed.mappings || parsed.question || excerpt;
    remember(custom ? {target,lifetime,recurring,oneSource,subSource,written:parsed.mappings,question:parsed.question,focus} : undefined);
  },[parsed,target,lifetime,recurring,oneSource,subSource,focus,remember,excerpt]);
  function editRule() {
    back(parsed?.supported && target ? {target,lifetime,recurring,oneSource,subSource,written:parsed.mappings,question:parsed.question,focus} : undefined);
  }
  const oneTime = benefits(lifetime);
  const subscription = benefits(recurring);
  const inconsistent = oneTime && subscription && !consistentLabels([...oneTime,...subscription]);
  const written=parsed?.mappings;
  const unlisted=!written && !!(excerpt || parsed?.question);
  const incomplete=unlisted && (!lifetime.trim() || !recurring.trim());
  const invalidLife=!oneTime && (!unlisted || !!lifetime.trim());
  const invalidPlan=!subscription && (!unlisted || !!recurring.trim());
  const changed=written && (JSON.stringify(oneTime)!==JSON.stringify(written.lifetime) ||
    JSON.stringify(subscription)!==JSON.stringify(written.recurring));
  function editLists(){
    saveLists(undefined);
    setChosen(false);
    acceptNames(false);
    acceptDistinct(false);
    setError("");
  }
  function resetLists(){
    if(!written) return;
    // Restore both the names and the origin of each list. Leave the
    // selected action and question alone, even if a benefit is now absent.
    const lists:Lists=previousLists ?? {
      lifetime:written.lifetime.join(", "), recurring:written.recurring.join(", ")
    };
    editLists();
    if(!previousLists) saveLists({lifetime,recurring,oneSource,subSource});
    setLifetime(lists.lifetime);
    setRecurring(lists.recurring);
    setOneSource(lists.oneSource);
    setSubSource(lists.subSource);
  }
  const changedQuestion=parsed?.question && parsed.question.benefit!==focus;
  const changes:string[]=[];
  if (target && parsed?.supported) {
    if (changedQuestion) changes.push(focus ? "Focus on "+focus+"." : "Show all benefits together.");
    if (expiry!==parsed.values.expiry) changes.push(expiry==="associated"
      ? "Remove every benefit in "+target+"." : "Remove only "+target+" grants.");
    if (oneSource || (unlisted ? !!lifetime.trim() : JSON.stringify(oneTime)!==JSON.stringify(written?.lifetime??["Course"])))
      changes.push(oneTime ? "Lifetime grants "+oneTime.join(", ")+"." : "Review the Lifetime list.");
    if (subSource || (unlisted ? !!recurring.trim() : JSON.stringify(subscription)!==JSON.stringify(written?.recurring??["Course","Chat"])))
      changes.push(subscription ? target+" grants "+subscription.join(", ")+"." : "Review the "+target+" list.");
  }
  const choices=[...new Set([...(oneTime??[]),...(subscription??[])])];
  const absent=!!focus && !choices.includes(focus);
  const source=parsed?.clauses.find(clause=>clause.kind==="question")?.original;
  const undecided=!chosen && !!source && focus===parsed?.question?.benefit && competingLabels(source,focus,choices);
  const valid = oneTime && subscription && !inconsistent && !absent && !undecided;
  const flagged=valid ? reviewNames(choices) : [];
  const pairs=valid ? spellingPairs(subscription,[oneTime]) : [];
  const ready=valid && (!flagged.length || literal) && (!pairs.length || separate);
  async function confirm() {
    if (!parsed?.supported || !target || !ready || busy) return;
    const imports = [
      ...(oneSource ? [{ purchase: "Lifetime", source: oneSource.source, asOf: oneSource.asOf }] : []),
      ...(subSource ? [{ purchase: target, source: subSource.source, asOf: subSource.asOf }] : [])
    ];
    const scenario: Membership = {
      domain: "membership", proposal: draft, confirmed: true,
      facts: { products: [
        { id: "Lifetime", kind: "one-time", benefits: oneTime },
        { id: target, kind: "subscription", benefits: subscription }
      ] },
      rules: { target, expiry, renewal: "keep-until-expiry", guarantee: "preserve-active" },
      assumptions: ["one-user", "accurate-grants"], provenance: imports.length
        ? { source: imports.every(i => i.source === imports[0].source) ? imports[0].source : "mixed", imports }
        : { source: "synthetic" }
    };
    setBusy(true);
    setError("");
    try {
      const result = await post<MembershipResult>("analyze", scenario);
      if (matchesReplay(scenario,result)) setReview({scenario,result});
      else if (result?.verdict==="Unknown" && result.frames?.length===0) setError(result.explanation);
      else setError("The replay didn’t match your confirmed rule and purchases. Check the details and try again.");
    } catch { setError("Couldn’t reach the local checker. Try again when it’s available."); }
    finally { setBusy(false); }
  }
  return <>
    <div className="stage-heading">
      <div>
        <span className="eyebrow"><span className="number">01</span>Membership access</span>
        <h1 tabIndex={-1} ref={heading}>{review ? "Access replay" : start ? "Add a rule" : parsed?.needsList ? "Add benefits"
          : parsed?.conditionQuotes ? "Review the rule" : "Confirm the rule"}</h1>
      </div>
      <button className="secondary" onClick={editRule}><Icon name="back" size={16}/>{start?"Edit text":"Edit rule"}</button>
    </div>
    {excerpt && !excerpt.withQuestion && !review && <p className="selected-rule">{excerptQuestion(focus)} <span>· {sourceNote(excerpt)}</span></p>}
    {review ? <Replay {...review} excerpt={excerpt} focus={focus} changes={changes} /> : <section className="workspace confirm">
      <Proposal draft={draft} questionOnly={!!start} excerpt={excerpt}>
        {parsed?.supported && <DialogTrigger className="hint" disabled={busy}
          onClick={()=>showReading(true)}><Mark size={16}/>How this was read</DialogTrigger>}
      </Proposal>
      {reading && parsed?.supported && <Reading parsed={parsed} addedList={excerpt?.addedList} unlisted={unlisted} changes={changes} close={()=>showReading(false)}/>}
      {!parsed && !error && <p role="status">Reading the rule on this device…</p>}
      {start && <div className="issues question-start">
        <h2>What happens when {start.target} expires?</h2>
        <p role="status">Enter the expiry rule and what Lifetime and {start.target} each unlock.</p>
        <div className="actions">
          <DialogTrigger className="primary" onClick={()=>addDetails("fields")}>Add missing details<Icon name="arrow"/></DialogTrigger>
          <DialogTrigger className="secondary" onClick={()=>addDetails("document")}>Use a document</DialogTrigger>
        </div>
      </div>}
      {parsed?.needsList && <MissingList draft={draft} purchase={parsed.needsList} message={parsed.issues[0]}
        revise={editRule} apply={(text,line)=>complete(text,excerpt && {...excerpt,addedList:line})}/>}
      {parsed && !start && !parsed.needsList && !parsed.supported && <div role="alert" className="issues">
        <h2>{parsed.conditionQuotes ? "Check the conditions" : "This rule needs review"}</h2>
        {parsed.issues.map((message,i) => <RuleIssue key={i} message={message} quote={parsed.conditionQuotes?.[i]}/>)}
        {excerpt && parsed.needsRule && <p>Choose the text that states the rule, including any exceptions.</p>}
        <button className="secondary" onClick={editRule}>Revise proposal<Icon name="arrow"/></button>
      </div>}
      {start && adding==="fields" && <RuleGuide question={{...start,text:draft}} close={()=>addDetails(undefined)} use={complete} replacing/>}
      {start && adding==="document" && <PolicyText draft={draft} close={()=>addDetails(undefined)} use={complete}/>}
      {parsed?.supported && target && <fieldset disabled={busy} className="confirm-grid">
        <div><h2>What happens</h2>
          <label>At expiry<select value={expiry} onChange={event => setExpiry(event.target.value as typeof expiry)}>
            <option value="associated">Remove all plan benefits</option>
            <option value="membership-only-v1">Remove only plan grants</option>
          </select></label>
          {expiry !== parsed.values.expiry && <p className="notice" role="status">You changed the original interpretation. Confirm to test this version.</p>}
          {/* A comma cannot be a name in either purchase list. */}
          <label>Benefit to check<select value={undecided?",":focus} aria-invalid={(absent && !incomplete) || undecided}
            onChange={event=>{setFocus(event.target.value);setChosen(true)}}>
            {undecided && <option value="," disabled>Choose a benefit</option>}
            <option value="">All benefits</option>
            {absent && <option value={focus} disabled>{focus}{!incomplete && " · Missing"}</option>}
            {choices.map(name=><option key={name} value={name}>{name}</option>)}
          </select></label>
          {undecided && <p role="alert">Your question could refer to two benefit names. Choose which one to follow.</p>}
          {changedQuestion && <p className="notice" role="status" data-question-edit>
            Your written question asks about {parsed.question?.benefit || "all benefits"}. Confirm to focus on {focus || "all benefits"}.
          </p>}
          {focus && !undecided && <p className="notice" role="status">
            {!excerpt && !parsed.question && excerptQuestion(focus)+" "}The verdict covers all benefits.
          </p>}
          <p>Cancellation stops renewal. Access lasts until {target} expires.</p>
          <p><strong>Guarantee</strong> · Keep benefits from other active purchases.</p>
        </div>
        <div>
          <div className="mapping-head"><h2>Benefits by purchase</h2>
            {!portable && <DialogTrigger className="secondary" onClick={() => showCatalog(true)}>Browse Whop</DialogTrigger>}
          </div>
          {written ? <p className="notice" role="status">{changed
            ? "These benefits differ from your rule. Confirm to use the edited lists."
            : oneSource || subSource ? "The imported benefits match your rule."
            : "Benefits from your rule. Check both lists before confirming."}
            {(changed || previousLists || oneSource || subSource) && <> <button className="list-reset" onClick={resetLists}>
              {previousLists ? "Undo list reset" : "Use written lists"}
            </button></>}
          </p>
            : unlisted ? <p className="notice" role="status">
              The text has no benefit lists. {incomplete
                ? "Enter what Lifetime and "+target+" each grant."
                : "Check both lists you supplied before confirming."}
            </p>
            : saved && <p className="notice" role="status">{saved.target === target && !saved.written
            ? "Check your previous benefits before confirming this rule."
            : "The plan or lists changed. Review the sample benefits for this example."}</p>}
          <label>Lifetime grants<input value={lifetime} spellCheck={false} autoComplete="off" required={unlisted} aria-invalid={invalidLife} onChange={e => {
            setLifetime(e.target.value); setOneSource(undefined); editLists();
          }}/></label>
          {oneSource && <p className="caption">{oneSource.title} · {oneSource.source} · {new Date(oneSource.asOf).toLocaleString()}</p>}
          <label>{target} grants<input value={recurring} spellCheck={false} autoComplete="off" required={unlisted} aria-invalid={invalidPlan} onChange={e => {
            setRecurring(e.target.value); setSubSource(undefined); editLists();
          }}/></label>
          {subSource && <p className="caption">{subSource.title} · {subSource.source} · {new Date(subSource.asOf).toLocaleString()}</p>}
          <small>{!written && !unlisted && !saved
            ? "These lists start with sample benefits. Use commas between names."
            : "Enter names separated by commas. Keep any conditions in the proposed rule."}</small>
          <NameWarning names={flagged} agreed={literal} onChange={acceptNames}/>
          <SpellingCheck pairs={pairs} agreed={separate} onChange={acceptDistinct}/>
          {!valid && !undecided && (!incomplete || invalidLife || invalidPlan) && <p role="alert">{absent && oneTime && subscription
            ? "“" + focus + "” is missing from the lists. Check the spelling or choose a different benefit."
            : lifetime.length>1200 || recurring.length>1200
            ? "Use up to 1,200 characters per list. Check for extra spaces."
            : inconsistent ? "Use matching capitalization for shared benefits."
            : "Enter 1 to 8 distinct benefits per purchase, up to 64 characters each. Remove hidden control characters."}</p>}
        </div>
      </fieldset>}
      {error && <p role="alert">{error}</p>}
      {!portable && catalog && target && <Catalog target={target} close={() => showCatalog(false)} choose={(slot, item) => {
        editLists();
        if (slot === "one") { setOneSource(item); setLifetime(item.benefits); }
        else { setSubSource(item); setRecurring(item.benefits); }
        showCatalog(false);
      }}/>}
      <div className="details"><span>{oneSource || subSource ? "Review imported benefits" : "Local interpretation"} · One student, synthetic purchases</span>
        {!start && <button className="primary" disabled={busy || !parsed?.supported || !ready} onClick={confirm}>
          {busy ? "Checking…" : "Confirm and replay"}<Icon name="arrow"/></button>}
      </div>
    </section>}
  </>;
}
