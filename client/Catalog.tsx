import { useEffect, useState } from "react";
import type { Source, WhopPage } from "../server/whop.ts";
import { Dialog, Icon } from "./Controls.tsx";

export type Imported = { source: Source; asOf: string; title: string; benefits: string };
const names = { public: "Public", catalog: "My catalog", sandbox: "Sandbox" };
const issues = {
  "invalid": "This response was incomplete. Check the mapping manually.",
  "unconfigured": "This read is not configured. You can still use synthetic purchases.",
  "rate-limited": "Whop is limiting requests. Try later or use the local example.",
  "unauthorized": "Whop declined this read. Check the server account configuration.",
  "offline": "Whop is unavailable. Your local example is still ready.",
  "timeout": "Whop took too long to respond. You can continue locally."
};

export function Catalog({ target, choose, close }: {
  target: string; choose: (slot: "one" | "recurring", item: Imported) => void; close: () => void
}) {
  const [query, setQuery] = useState<{source: Source; after: string}>({source: "public", after: ""});
  const [page, setPage] = useState<WhopPage>();
  const { source } = query;
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (source === "catalog") params.set("source", source);
    if (query.after) params.set("after", query.after);
    const route = source === "sandbox" ? "sandbox/memberships" : "products";
    fetch("./api/whop/" + route + (params.size ? "?" + params.toString() : ""), {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(4300)])
    }).then(async res => {
      const data: WhopPage = await res.json();
      if (!res.ok || data.source !== source) throw Error();
      if (!controller.signal.aborted) setPage(data);
    }).catch(() => {
      if (!controller.signal.aborted) setPage({ ok: false, source, reason: "offline" });
    });
    return () => controller.abort();
  }, [query]);

  function load(next: Source, after = "") {
    setPage(undefined);
    setQuery({ source: next, after });
  }
  return <Dialog title="Whop · Read only" close={close}>
    <p>Use product experiences to suggest benefits. You’ll confirm each mapping before replay.</p>
    <div className="sources" role="group" aria-label="Whop source">
      {(Object.keys(names) as Source[]).map(id => <button key={id} aria-pressed={id === source} onClick={() => load(id)}>{names[id]}</button>)}
    </div>
    {!page ? <p role="status">Reading {names[source].toLowerCase()} data…</p>
      : !page.ok ? <div><p role="status">{issues[page.reason]}</p>
        <button className="secondary" onClick={() => load(source, query.after)}>Try again</button>
        <button onClick={close}>Continue locally</button></div>
      : <>
        <p className="caption">{names[source]} · Read <time dateTime={page.asOf}>{new Date(page.asOf).toLocaleString()}</time></p>
        {source === "sandbox" && <p className="caption">Sandbox membership states only. The replay uses synthetic events.</p>}
        {!page.items.length && <p>No results on this page.</p>}
        <ul className="catalog">
          {page.items.map((item, i) => {
            const mapping: Imported = { title: item.title, source, asOf: page.asOf, benefits: item.experiences.join(", ") };
            const canUse = item.experiences.length > 0 && item.experiences.length <= 8 && item.experiences.every(s => s.length <= 64 && !s.includes(","));
            return <li data-product key={i}>
              <strong>{item.title}</strong><div className="caption">{item.billing}{item.status && " · " + item.status}
              {item.periodEnd && " · Period ends " + new Date(item.periodEnd).toLocaleDateString()}</div>
              {source !== "sandbox" && <>
                <p>{mapping.benefits || "No experiences listed."}</p>
                {canUse ? <div className="actions">
                  <button className="secondary" onClick={() => choose("one", mapping)}>Use for Lifetime</button>
                  <button className="secondary" onClick={() => choose("recurring", mapping)}>Use for {target}</button>
                </div> : <small>Enter the benefits manually.</small>}
              </>}
            </li>;
          })}
        </ul>
        <div className="actions">
          {query.after && <button onClick={() => load(source)}>First page</button>}
          {page.next && <button className="primary" onClick={() => load(source, page.next!)}>
            {source === "sandbox" ? "Next memberships" : "Next products"}<Icon name="next"/></button>}
        </div>
      </>}
  </Dialog>;
}
