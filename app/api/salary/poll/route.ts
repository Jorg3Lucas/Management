import { getSessionUser } from "@/lib/auth";
import { applyPollStatus, getSalaryPollState, isSalaryBridgeAuthorized, resetSalaryVotes } from "@/lib/salary-realtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorized(request: Request): Promise<boolean> {
  if (isSalaryBridgeAuthorized(request)) return true;
  const user = await getSessionUser();
  return user?.role === "ADMIN";
}

/**
 * Eventos da enquete empurrados pelo bot:
 *   POST /api/salary/poll  { status: "open" | "closed", week, pollClosesAt }
 *   POST /api/salary/poll  { event: "votes-reset", week? }
 *   GET  /api/salary/poll  -> estado atual da enquete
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

  if (body.event === "votes-reset" || body.action === "reset") {
    const count = resetSalaryVotes(body.week);
    return Response.json({ ok: true, event: "votes-reset", count });
  }

  const state = applyPollStatus(body);
  return Response.json({ ok: true, event: "poll", ...state });
}

export async function GET(request: Request): Promise<Response> {
  if (!(await authorized(request))) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }
  return Response.json(getSalaryPollState());
}
