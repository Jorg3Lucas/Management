import { getServerByCode } from "@/lib/queries";
import { getSessionUser } from "@/lib/auth";
import { resolveSalaryBridgeAuth, salaryRealtimeSnapshot, type SalaryScope } from "@/lib/salary-realtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function readScope(request: Request): Promise<SalaryScope | null> {
  const bridge = resolveSalaryBridgeAuth(request);
  if (bridge) return bridge;
  const user = await getSessionUser();
  if (!user) return null;
  const code = new URL(request.url).searchParams.get("server") ?? "";
  const server = getServerByCode(code);
  return server ? { serverId: server.id, serverCode: server.code } : null;
}

/** Snapshot do salão do salário: GET /api/salary/state?week=AAAA-MM-DD&server=EU11 */
export async function GET(request: Request): Promise<Response> {
  const scope = await readScope(request);
  if (!scope) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }
  const week = new URL(request.url).searchParams.get("week");
  return Response.json(salaryRealtimeSnapshot(scope, week));
}
