import { saveFeedback } from "./feedback.ts";
import { verification } from "./proof.ts";

export interface Environment {
  version: string;
  privateDir: string;
  releaseDir: string;
}

export async function handle(request: Request, env: Environment): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (request.method === "GET" && pathname === "/api/verification") {
    const requested = new URL(request.url).searchParams.get("policy");
    return Response.json({ version: env.version, ...await verification(env.releaseDir, requested) });
  }
  if (request.method === "POST" && pathname === "/api/feedback") return saveFeedback(request, env);
  if (request.method === "GET" && pathname === "/api/health") {
    return Response.json({ ok: true, version: env.version });
  }
  return Response.json({ error: "No matching route." }, { status: 404 });
}
