import { normalizeLabel as benefitLabel, validLabel as validBenefit } from "./labels.ts";
export { benefitLabel, validBenefit };

export function consistentLabels(names:string[]) {
  const spelling = new Map<string,string>();
  for (const name of names) {
    const key=name.toLowerCase();
    if (spelling.has(key) && spelling.get(key)!==name) return false;
    spelling.set(key,name);
  }
  return true;
}

// One format for the confirmation fields and the optional written lists.
export function benefitList(text: string) {
  if (text.length>1200) return null;
  const names = text.split(",").map(s => benefitLabel(s.trim()));
  return names.length <= 8 && names.every(validBenefit) &&
    new Set(names.map(s => s.toLowerCase())).size === names.length ? names : null;
}
