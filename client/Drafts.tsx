import { createContext, useCallback, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { DegreePlan } from "../server/graduation.ts";
import type { Illustration } from "../server/gallery.ts";
import type { Scenario } from "./examples.ts";
import type { MappingDraft } from "./Membership.tsx";

export type Fields = Record<string,string>;
type Entry = {
  purchases?: MappingDraft;
  history?: (DegreePlan | Illustration)[];
  fields?: Fields;
};
type Edits = Partial<Record<Scenario,Entry>>;
type State = [Edits,Dispatch<SetStateAction<Edits>>];
const Tab = createContext<State | null>(null);

// Keep only inputs in this React tree. Remounting an example recomputes
// its answer. Refreshing the page discards every draft, including imports.
export function Drafts({children}:{children:ReactNode}) {
  const state=useState<Edits>({});
  return <Tab.Provider value={state}>{children}</Tab.Provider>;
}

function useTab() {
  const tab=useContext(Tab);
  if(!tab) throw Error("The example is outside its tab.");
  return tab;
}

export function useDraft<K extends keyof Entry>(id:Scenario,key:K) {
  const [entries,change]=useTab();
  const save=useCallback((value:Entry[K])=>{
    change(old=>old[id]?.[key]===value ? old : {...old,[id]:{...old[id],[key]:value}});
  },[change,id,key]);
  return [entries[id]?.[key],save] as const;
}

export function useEditedExamples() {
  const [entries]=useTab();
  return (id:Scenario)=>Object.values(entries[id]??{}).some(value=>value!==undefined);
}
