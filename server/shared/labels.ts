// Normalize human-readable labels only. Keep opaque IDs byte-for-byte intact.
export function normalizeLabel(value:string) {
  return value.normalize("NFC").replace(/\p{Zs}+/gu," ");
}

export function validLabel(value:string) {
  return value.length > 0 && value.length <= 64 && value.isWellFormed() && value === value.trim() &&
    !/[\p{Cc}\u00ad\u061c\u200b\u200e\u200f\u2028-\u202e\u2060\u2066-\u2069\ufeff]/u.test(value);
}
