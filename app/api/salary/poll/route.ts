import { getServerByCode } from "@/lib/queries";
import { getSessionUser } from "@/lib/auth";
import {
  applyPollStatus,
  getSalaryPollState,
  resolveSalaryBridgeAuth,
  resetSalaryVotes,
  type SalaryScope,
} from "@/lib/salary-realtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function readScope(request: Request): Promise<SalaryScope | null> {
  const bridge = resolveSalaryBridgeAuth(request);
  if (bridge) return bridge;
  const user = await getSessionUser();
  if (user?.role !== "ADMIN") return null;
  const code = new URL(request.url).searchParams.get("server") ?? "";
  const server = getServerByCode(code);
  return server ? { serverId: server.id, serverCode: server.code } : null;
}

/**
 * Eventos da enquete empurrados pelo bot:
 *   POST /api/salary/poll  { status: "open" | "closed", week, pollClosesAt }
 *   POST /api/salary/poll  { event: "votes-reset", week? }
 *   GET  /api/salary/poll?server=EU11  -> estado atual da enquete
 */
export async function POST(request: Request): Promise<Response> {
  const scope = resolveSalaryBridgeAuth(request);
  if (!scope) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Corpo JSON inválido." }, { status: 400 });
  }

  if (body.event === "votes-reset" || body.action === "reset") {
    const count = resetSalaryVotes(scope, body.week);
    return Response.json({ ok: true, event: "votes-reset", server: scope.serverCode, count });
  }

  const state = applyPollStatus(scope, body);
  return Response.json({ ok: true, event: "poll", server: scope.serverCode, ...state });
}

export async function GET(request: Request): Promise<Response> {
  const scope = await readScope(request);
  if (!scope) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }
  return Response.json({ server: scope.serverCode, ...getSalaryPollState(scope.serverId) });
}
