import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { once } from "node:events";
import type { AddressInfo } from "node:net";

export async function listen(port: number, run: (request: Request) => Promise<Response>) {
  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    try {
      const host = req.headers.host ?? "";
      const origin = req.headers.origin;
      if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host) ||
          (origin && origin !== "http://" + host) || !req.url?.startsWith("/") || req.url.startsWith("//")) {
        res.writeHead(403).end();
        return;
      }
      const controller=new AbortController();
      res.once("close",()=>{if(!res.writableEnded)controller.abort();});
      const chunks: Buffer[] = [];
      const limit=/^(?:\/v\/[a-z0-9-]+)?\/api\/analyze-document$/.test(req.url.split("?")[0])?8*1024*1024+1024:65536;
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > limit) {
          res.writeHead(413).end();
          return;
        }
        chunks.push(chunk);
      }
      const request = new Request("http://" + host + req.url, {
        method: req.method,signal:controller.signal,
        headers: { "content-type": req.headers["content-type"] ?? "" },
        body: size ? Buffer.concat(chunks) : undefined
      });
      const response = await run(request);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "The local service could not complete this request." }));
    }
  });
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  return {
    url: "http://127.0.0.1:" + (server.address() as AddressInfo).port,
    async stop() {
      if (!server.listening) return;
      const done = once(server, "close");
      server.close();
      server.closeAllConnections();
      await done;
    }
  };
}

export function route(request: Request, path: string) {
  const target = new URL(request.url);
  target.pathname = path;
  return new Request(target, request);
}
