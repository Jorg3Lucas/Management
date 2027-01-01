import { getSessionUser } from "@/lib/auth";
import { queryAll } from "@/lib/db";
import { getServerByCode, listServers } from "@/lib/queries";
import { resolveRankingApiToken } from "@/lib/ranking-token";

export const runtime = "nodejs";

/**
 * API de leitura do ranking salvo no painel, para bots externos.
 *
 *   GET /api/ranking                        -> ranking de todos os servidores
 *   GET /api/ranking?server=EU011           -> apenas um servidor
 *   GET /api/ranking?server=EU011,EU021     -> vários servidores
 *   GET /api/ranking?limit=50               -> limite opcional de jogadores por servidor (sem limite por padrão)
 *
 * Autenticação: Authorization: Bearer $RANKING_API_TOKEN (ou $SYNC_TOKEN) ou sessão de admin.
 * Os dados vêm do último sync salvo no painel: nunca ficam vazios por causa de bug do fórum.
 */
export async function GET(request: Request): Promise<Response> {
  if (!(await isAuthorized(request))) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }

  const url = new URL(request.url);
  const rawServer = url.searchParams.get("server");
  const rawLimit = url.searchParams.get("limit");
  const parsedLimit = rawLimit === null ? null : Number(rawLimit);
  // Sem `limit`, devolve o ranking inteiro salvo de cada servidor.
  const limit =
    parsedLimit !== null && Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.floor(parsedLimit)
      : -1;

  let servers;
  if (rawServer) {
    const codes = rawServer
      .split(",")
      .map((code) => code.trim().toUpperCase())
      .filter(Boolean);
    if (codes.length === 0) {
      return Response.json({ error: "Servidor inválido." }, { status: 400 });
    }
    const found = codes.map((code) => getServerByCode(code));
    const missing = codes.filter((_, index) => !found[index]);
    if (missing.length > 0) {
      return Response.json({ error: `Servidor não encontrado: ${missing.join(", ")}.` }, { status: 404 });
    }
    servers = found.filter((server): server is NonNullable<typeof server> => Boolean(server));
  } else {
    servers = listServers();
  }

  const payload = servers.map((server) => {
    const totals = queryAll<{ total: number }>(
      "SELECT COUNT(*) AS total FROM characters WHERE server_id = ? AND gone_at IS NULL",
      server.id,
    );
    const players = queryAll<{
      name: string;
      clan: string | null;
      clan_stance: string | null;
      class_name: string | null;
      level: number | null;
      power_score: number;
      peak_power: number;
      rank_position: number | null;
      last_seen_at: string | null;
    }>(
      `SELECT c.name, c.clan, r.stance AS clan_stance, c.class_name, c.level,
              c.power_score, c.peak_power, c.rank_position, c.last_seen_at
       FROM characters c
       LEFT JOIN clan_relations r ON r.server_id = c.server_id AND r.clan_id = c.clan_id
       WHERE c.server_id = ? AND c.gone_at IS NULL
       ORDER BY c.rank_position IS NULL, c.rank_position ASC, c.peak_power DESC, c.name COLLATE NOCASE ASC
       LIMIT ?`,
      server.id,
      limit,
    );

    return {
      code: server.code,
      label: server.label,
      group: server.group_name,
      worldId: server.world_id,
      worldgroupId: server.worldgroup_id,
      lastSyncAt: server.last_sync_at,
      lastSyncStatus: server.last_sync_status,
      totalPlayers: totals[0]?.total ?? 0,
      players: players.map((player, index) => ({
        rank: player.rank_position ?? index + 1,
        name: player.name,
        clan: player.clan,
        clanStance: player.clan_stance,
        className: player.class_name,
        level: player.level,
        power: player.power_score,
        peakPower: player.peak_power,
        lastSeenAt: player.last_seen_at,
      })),
    };
  });

  return Response.json({
    generatedAt: new Date().toISOString(),
    limit: limit === -1 ? null : limit,
    servers: payload,
  });
}

async function isAuthorized(request: Request): Promise<boolean> {
  const header = request.headers.get("authorization");
  const bearer = header?.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (bearer && resolveRankingApiToken(bearer)) return true;

  const token = process.env.RANKING_API_TOKEN || process.env.SYNC_TOKEN;
  if (token && header === `Bearer ${token}`) return true;

  const user = await getSessionUser();
  return user?.role === "ADMIN";
}
