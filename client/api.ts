declare const __PORTABLE__: boolean;
export const portable = typeof __PORTABLE__ !== "undefined" && __PORTABLE__;
export type Check = "analyze" | "parse" | "repair" | "combinations";

export async function post<T>(path: Check, body: unknown): Promise<T> {
  if (portable) return (await import("./portable.ts")).calculate<T>(path, body);
  const res = await fetch("./api/" + path, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(4500)
  });
  if (!res.ok) throw Error("Service unavailable");
  return res.json();
}
