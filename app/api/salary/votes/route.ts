import { getSessionUser } from "@/lib/auth";
import { applyBotVote, isSalaryBridgeAuthorized, salaryPollVotes } from "@/lib/salary-realtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorized(request: Request): Promise<boolean> {
  if (isSalaryBridgeAuthorized(request)) return true;
  const user = await getSessionUser();
  return user?.role === "ADMIN";
}

/**
 * Votos do voto semanal empurrados pelo bot:
 *   POST /api/salary/votes  { userId, displayName, rankedName, yellowPercent, purplePercent, week? }
 *   GET  /api/salary/votes?week=AAAA-MM-DD  -> votos gravados na semana
 */
export async function POST(request: Request): Promise<Response> {
  if (!(await authorized(request))) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Corpo JSON inválido." }, { status: 400 });
  }

  const result = applyBotVote({
    userId: String(body.userId ?? ""),
    userName: typeof body.userName === "string" ? body.userName : null,
    displayName: typeof body.displayName === "string" ? body.displayName : null,
    rankedName: typeof body.rankedName === "string" ? body.rankedName : null,
    yellowPercent: body.yellowPercent,
    purplePercent: body.purplePercent,
    week: typeof body.week === "string" ? body.week : null,
  });

  if (!result.ok) return Response.json(result, { status: 400 });
  return Response.json(result);
}

export async function GET(request: Request): Promise<Response> {
  if (!(await authorized(request))) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }
  const week = new URL(request.url).searchParams.get("week");
  const votes = week ? salaryPollVotes(week) : [];
  return Response.json({ week, votes });
}
