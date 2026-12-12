// Only user-facing benefit labels go through this comparison. Keep opaque
// purchase IDs and the verified grant-removal operation byte-for-byte intact.
export function benefitLabel(value:string) {
  return value.normalize("NFC").replace(/\p{Zs}+/gu," ");
}

export function validBenefit(value:string) {
  return value.length > 0 && value.length <= 64 && value.isWellFormed() && value === value.trim() &&
    !/[\p{Cc}\u00ad\u061c\u200b\u200e\u200f\u2028-\u202e\u2060\u2066-\u2069\ufeff]/u.test(value);
}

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
