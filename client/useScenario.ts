import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { DegreePlan } from "../server/graduation.ts";
import type { Illustration } from "../server/gallery.ts";
import { post } from "./api.ts";

// Keep changes reversible within the current scenario. Results are tied to the
// exact input object so a late response cannot confirm an edit or an undo.
export function useScenario<T extends DegreePlan | Illustration, R>(initial: T) {
  const [history, setHistory] = useState([initial]);
  const current = history.at(-1)!;
  const [answer, setAnswer] = useState<{input:T; result?: R; error?: string}>();
  const [retry, setRetry] = useState(0);
  const answerRef = useRef<HTMLDivElement>(null);
  const returnAfterRetry = useRef<T | undefined>(undefined);
  useEffect(() => {
    let active = true;
    Promise.all([post<R>("analyze", current), import("./localAnswer.ts")]).then(([result, checker]) => {
      if (!active) return;
      if (checker.matchesExample(current, result)) setAnswer({input:current, result});
      else setAnswer({input:current, error:"The answer didn’t match your inputs. Your changes are still here."});
    }).catch(() => {
      if (active) setAnswer({input:current, error:"The local checker is unavailable. Your changes are still here."});
    });
    return () => { active = false; };
  }, [current, retry]);
  const latest = current === answer?.input ? answer : undefined;
  useLayoutEffect(() => {
    if (returnAfterRetry.current !== current) { returnAfterRetry.current=undefined; return; }
    if (!latest) return;
    returnAfterRetry.current=undefined;
    const result = answerRef.current;
    (latest.error ? result?.querySelector("button") : result)?.focus();
  }, [current, latest]);
  return {
    current, answerRef, result: latest?.result, error: latest?.error, canUndo: history.length > 1,
    update: (next:T) => setHistory(old => [...old.slice(-49), next]),
    reset: () => setHistory([initial]),
    undo: () => setHistory(old => old.length > 1 ? old.slice(0,-1) : old),
    retry: () => { returnAfterRetry.current=current; setAnswer(undefined); setRetry(value => value+1); }
  };
}
