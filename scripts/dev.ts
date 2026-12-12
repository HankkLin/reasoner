import { createServer } from "vite";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import { handle } from "../server/api.ts";
import { listen } from "./http.ts";
import { privateDir } from "./release.ts";
import { viteOptions } from "./build.ts";
import { compileProof } from "./lean.ts";
import { compileReason } from "./reason.ts";

export async function startDev(port = 5173, apiPort = 5174) {
  const version = "dev-" + randomUUID();
  const releaseDir = resolve(".preview", version);
  await compileProof(releaseDir);
  await compileReason(releaseDir);
  const api = await listen(apiPort, req => handle(req, { version, privateDir, releaseDir }));
  try {
    const vite = await createServer({ ...viteOptions(version), server: {
      host: "127.0.0.1", port, strictPort: true,
      fs: { allow: [resolve("client"), resolve("server/shared"), resolve("node_modules")] },
      proxy: { "/api/": { target: api.url } }
    } });
    await vite.listen();
    return { version, url: "http://127.0.0.1:" + (vite.httpServer!.address() as AddressInfo).port, api: api.url,
      async stop() { await Promise.all([vite.close(), api.stop()]); } };
  } catch (error) {
    await api.stop();
    throw error;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pair = await startDev();
  console.log("Development", pair.url, "API", pair.api, pair.version);
}
