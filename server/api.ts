export interface Environment {
  version: string;
  privateDir: string;
  releaseDir: string;
}

export async function handle(request: Request, env: Environment): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (request.method === "GET" && pathname === "/api/health") {
    return Response.json({ ok: true, version: env.version });
  }
  return Response.json({ error: "No matching route." }, { status: 404 });
}
