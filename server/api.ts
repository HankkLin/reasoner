import { saveFeedback } from "./feedback.ts";
import { reasonRequest } from "./reason.ts";
import { analyzeDocument } from "./analyzeDocument.ts";
import { verification } from "./proof.ts";
import { analyzeMembership, repair } from "./membership.ts";
import { analyzeCombinations } from "./combinations.ts";
import { parseRule } from "./language.ts";
import { whopRoute } from "./whop.ts";
import { analyzeDegree } from "./graduation.ts";
import { analyzeGallery } from "./gallery.ts";

export interface Environment {
  version: string;
  privateDir: string;
  releaseDir: string;
}

export async function handle(request: Request, env: Environment): Promise<Response> {
  const { pathname } = new URL(request.url);
  if(request.method==="POST" && pathname==="/api/analyze-document")return analyzeDocument(request,env.releaseDir);
  if(request.method==="POST" && pathname==="/api/reason")
    return reasonRequest(await request.json().catch(()=>null), env.releaseDir);
  if (request.method === "GET" && ["/api/whop/products", "/api/whop/sandbox/memberships"].includes(pathname)) {
    return whopRoute(new URL(request.url));
  }
  if (request.method === "POST" && pathname === "/api/combinations") {
    return Response.json(analyzeCombinations(await request.json().catch(()=>null)));
  }
  if (request.method === "POST" && pathname === "/api/parse") {
    return Response.json(parseRule(await request.json().catch(() => null)));
  }
  if (request.method === "POST" && (pathname === "/api/analyze" || pathname === "/api/repair")) {
    const data = await request.json().catch(() => null);
    if (pathname === "/api/analyze" && data?.domain === "graduation") return Response.json(analyzeDegree(data));
    if (pathname === "/api/analyze" && ["string","bilt","peri","netlify","vert"].includes(data?.domain))
      return Response.json(analyzeGallery(data));
    const result = pathname === "/api/repair" ? await repair(data, env.releaseDir)
      : await analyzeMembership(data, env.releaseDir);
    return Response.json(result);
  }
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
