export async function post<T>(path: "analyze" | "parse" | "repair" | "combinations", body: unknown): Promise<T> {
  const res = await fetch("./api/" + path, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(4500)
  });
  if (!res.ok) throw Error("Service unavailable");
  return res.json();
}
