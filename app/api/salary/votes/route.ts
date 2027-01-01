import { getServerByCode } from "@/lib/queries";
import { getSessionUser } from "@/lib/auth";
import { applyBotVote, resolveSalaryBridgeAuth, salaryPollVotes, type SalaryScope } from "@/lib/salary-realtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Leitura: token do bot ou admin logado com `?server=EU11`. */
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
 * Votos do voto semanal empurrados pelo bot:
 *   POST /api/salary/votes  { userId, userName?, displayName?, discordName?, rankedName?, yellowPercent, purplePercent, week? }
 *   GET  /api/salary/votes?week=AAAA-MM-DD&server=EU11  -> votos gravados na semana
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

  const result = applyBotVote(scope, {
    userId: String(body.userId ?? ""),
    userName: typeof body.userName === "string" ? body.userName : null,
    displayName: typeof body.displayName === "string" ? body.displayName : null,
    discordName: typeof body.discordName === "string" ? body.discordName : null,
    rankedName: typeof body.rankedName === "string" ? body.rankedName : null,
    yellowPercent: body.yellowPercent,
    purplePercent: body.purplePercent,
    week: typeof body.week === "string" ? body.week : null,
  });

  if (!result.ok) return Response.json(result, { status: 400 });
  return Response.json({ ...result, server: scope.serverCode });
}

export async function GET(request: Request): Promise<Response> {
  const scope = await readScope(request);
  if (!scope) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }
  const week = new URL(request.url).searchParams.get("week");
  const votes = week ? salaryPollVotes(week, scope.serverId) : [];
  return Response.json({ server: scope.serverCode, week, votes });
}
