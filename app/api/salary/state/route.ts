import { getSessionUser } from "@/lib/auth";
import { isSalaryBridgeAuthorized, salaryRealtimeSnapshot } from "@/lib/salary-realtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorized(request: Request): Promise<boolean> {
  if (isSalaryBridgeAuthorized(request)) return true;
  const user = await getSessionUser();
  return Boolean(user);
}

/** Snapshot do salão do salário: GET /api/salary/state?week=AAAA-MM-DD */
export async function GET(request: Request): Promise<Response> {
  if (!(await authorized(request))) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }
  const week = new URL(request.url).searchParams.get("week");
  return Response.json(salaryRealtimeSnapshot(week));
}
