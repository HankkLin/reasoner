import { useEffect, useState } from "react";
import { post } from "./api.ts";

// Keep changes reversible within the current scenario. Results are tied to the
// exact input object so a late response cannot confirm an edit or an undo.
export function useScenario<T, R>(initial: T) {
  const [history, setHistory] = useState([initial]);
  const current = history.at(-1)!;
  const [answer, setAnswer] = useState<{input:T; result?: R; error?: string}>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    post<R>("analyze", current).then(result => {
      if (active) setAnswer({input:current, result});
    }).catch(() => {
      if (active) setAnswer({input:current, error:"The local checker is unavailable. Your changes are still here."});
    });
    return () => { active = false; };
  }, [current, retry]);
  const latest = current === answer?.input ? answer : undefined;
  return {
    current, result: latest?.result, error: latest?.error, canUndo: history.length > 1,
    update: (next:T) => setHistory(old => [...old.slice(-49), next]),
    reset: () => setHistory([initial]),
    undo: () => setHistory(old => old.length > 1 ? old.slice(0,-1) : old),
    retry: () => { setAnswer(undefined); setRetry(value => value+1); }
  };
}
