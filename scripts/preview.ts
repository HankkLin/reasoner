import { extname, join } from "node:path";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { base, privateDir, release, versions } from "./release.ts";
import { listen, route } from "./http.ts";
import type { handle as handler } from "../server/api.ts";

const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png"
};
const missing = () => new Response("Unknown preview resource", { status: 404 });

export async function startPreview(root = base, data = privateDir, webPort = 4173, apiPort = 4174) {
  const identify = (req: Request) => {
    const { pathname } = new URL(req.url);
    const pinned = /^\/v\/([a-z0-9-]+)(\/.*)$/.exec(pathname);
    const version = pinned?.[1] ?? versions(root).current;
    return { version, path: pinned?.[2] ?? pathname, dir: release(root, version) };
  };
  const api = await listen(apiPort, async request => {
    const { version, path, dir } = identify(request);
    if (!path.startsWith("/api/")) return missing();
    const module: { handle: typeof handler } = await import(/* @vite-ignore */ pathToFileURL(join(dir, "server", "api.ts")).href);
    return module.handle(route(request, path), { version, privateDir: data, releaseDir: dir });
  });
  try {
    const front = await listen(webPort, async request => {
      const { version, path, dir } = identify(request);
      const { pathname, search } = new URL(request.url);
      if (pathname === "/") return new Response(null, { status: 302, headers: { Location: "/v/" + version + "/" + search } });
      if (path === "/versions") return Response.json(versions(root));
      if (path.startsWith("/api/")) return fetch(api.url + pathname + search, {
        method: request.method, headers: request.headers,
        body: request.body ? await request.arrayBuffer() : undefined
      });
      const asset = path === "/" ? "index.html" : path.slice(1);
      const format = mime[extname(asset)];
      if (!format || !/^(?:assets\/)?[a-zA-Z0-9._-]+$/.test(asset)) return missing();
      try {
        const bytes = await readFile(join(dir, "web", asset));
        return new Response(new Uint8Array(bytes), { headers: { "Content-Type": format,
          "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'" } });
      } catch { return missing(); }
    });
    return { url: front.url, api: api.url, version: versions(root).current,
      async stop() { await Promise.all([front.stop(), api.stop()]); } };
  } catch (error) {
    await api.stop();
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  versions(base);
  const pair = await startPreview();
  console.log("Stable preview", pair.url, "API", pair.api, pair.version);
}
