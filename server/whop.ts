import { z } from "zod";

export const apiVersion = "2026-12-09-3";
export type Source = "public" | "catalog" | "sandbox";
export type Transport = (url: URL, options: RequestInit) => Promise<Response>;
type Keys = Partial<Record<"catalog" | "sandbox", { token?: string; account?: string }>>;
type Failure = "invalid" | "unconfigured" | "rate-limited" | "unauthorized" | "offline" | "timeout";
type Item = {
  title: string; billing: "Recurring" | "One-time" | "Unknown"; experiences: string[];
  status?: "Active" | "Renewal stopped" | "Ended" | "Unknown"; periodEnd?: string | null;
};
export type WhopPage = { source: Source } & (
  { ok: false; reason: Failure } |
  { ok: true; items: Item[]; asOf: string; apiVersion: string | null; next: string | null }
);

const account = z.object({ id: z.string() }).nullish();
const title = z.string().trim().min(1).max(250);
const variant = z.object({ billing_type: z.string().nullish() }).nullish();
const product = z.object({
  id: z.string().min(1), title, account, default_variant: variant,
  experiences: z.array(z.object({ name: title.nullish() })).max(500).nullish()
});
const subscription = z.object({
  account, product: z.object({ title }), variant,
  status: z.string().nullish(), cancel_at_period_end: z.boolean().nullish(),
  current_period_end: z.iso.datetime({offset: true}).nullish()
});
const cursor = z.string().min(1).max(1024);
const envelope = z.object({
  data: z.array(z.unknown()).max(50),
  page_info: z.object({ has_next_page: z.boolean(), end_cursor: cursor.nullish() })
});

function billing(kind: string | undefined | null): Item["billing"] {
  return kind === "one_time" ? "One-time" : kind === "renewal" ? "Recurring" : "Unknown";
}
function cleanItem(raw: unknown, source: Source, accountId?: string): Item {
  if (source === "sandbox") {
    const row = subscription.parse(raw);
    if (row.account?.id !== accountId) throw Error("Scope mismatch");
    const active = row.status === "active" || row.status === "trialing";
    const status = active ? row.cancel_at_period_end ? "Renewal stopped" : "Active" :
      row.status === "expired" ? "Ended" : "Unknown";
    return { title: row.product.title, status, periodEnd: row.current_period_end ?? null,
      billing: billing(row.variant?.billing_type), experiences: [] };
  }
  const item = product.parse(raw);
  if (source === "catalog" && item.account?.id !== accountId) throw Error("Scope mismatch");
  return { title: item.title, billing: billing(item.default_variant?.billing_type),
    experiences: [...new Set((item.experiences ?? []).flatMap(e => e.name ? [e.name] : []))] };
}

export async function readWhop(source: Source, after: string, keys: Keys, transport: Transport = fetch,
  timeoutMs = 3800): Promise<WhopPage> {
  const fail = (reason: Failure): WhopPage => ({ ok: false, source, reason });
  const url = new URL(source === "sandbox" ? "https://sandbox-api.whop.com/api/v1/memberships" :
    "https://api.whop.com/api/v1/products");
  const headers = new Headers({ "Api-Version-Date": apiVersion, "Accept": "application/json" });
  if (source !== "public") {
    const binding = keys[source];
    if (!binding?.token || !binding.account || !/^biz_[\w-]+$/.test(binding.account) ||
        !/^[!-~]+$/.test(binding.token) || keys.catalog?.token === keys.sandbox?.token) return fail("unconfigured");
    headers.set("Authorization", "Bearer " + binding.token);
    url.searchParams.set("account_id", binding.account);
  }
  url.searchParams.set("first", "4");
  if (after) {
    if (!cursor.safeParse(after).success) return fail("invalid");
    url.searchParams.set("after", after);
  }
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    const response = await transport(url, { method: "GET", headers, signal, redirect: "error", credentials: "omit" });
    if (response.status === 429) return fail("rate-limited");
    if ([401, 403].includes(response.status)) return fail("unauthorized");
    if (!response.ok) return fail("offline");
    const version = response.headers.get("Api-Version-Date");
    if (version && version !== apiVersion) return fail("invalid");
    try {
      const { data, page_info: info } = envelope.parse(await response.json());
      const next = info.has_next_page ? info.end_cursor : null;
      if (info.has_next_page && (!next || next === after)) return fail("invalid");
      const items = data.map(raw => cleanItem(raw, source, source === "public" ? undefined : keys[source]?.account));
      return { ok: true, source, items, asOf: new Date().toISOString(), apiVersion: version, next: next ?? null };
    } catch { return fail(signal.aborted ? "timeout" : "invalid"); }
  } catch { return fail(signal.aborted ? "timeout" : "offline"); }
}

export async function whopRoute(url: URL) {
  const params = url.searchParams;
  const sandbox = url.pathname === "/api/whop/sandbox/memberships";
  const selection = params.get("source") ?? "public";
  if ([...params.keys()].some(k => !["source", "after"].includes(k) || params.getAll(k).length !== 1)
    || (sandbox && params.has("source")) || !["public", "catalog"].includes(selection)) {
    return Response.json({ error: "Unsupported catalog option." }, { status: 400 });
  }
  const source = sandbox ? "sandbox" : selection === "catalog" ? "catalog" : "public";
  return Response.json(await readWhop(source, params.get("after") ?? "", {
    catalog: { token: process.env.WHOP_CATALOG_KEY, account: process.env.WHOP_CATALOG_ACCOUNT_ID },
    sandbox: { token: process.env.WHOP_SANDBOX_KEY, account: process.env.WHOP_SANDBOX_ACCOUNT_ID }
  }));
}
