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

// “Access to Workshop” could itself be a product label. Never guess
// between it and “Workshop” when both appear in the confirmed lists.
export const accessQuery=/^(?:(?:will|do) i (?:still )?(?:keep|have)|will i lose|what happens to) access to (.+)$/i;
export function competingLabels(original:string,focus:string,names:string[]) {
  if(!focus || !accessQuery.test(benefitLabel(original).replace(/^question: */i,""))) return false;
  const lower=names.map(name=>name.toLowerCase());
  return lower.includes(focus.toLowerCase()) && lower.includes("access to "+focus.toLowerCase());
}
