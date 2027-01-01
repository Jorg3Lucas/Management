import crypto from "node:crypto";
import { execute, queryOne } from "./db";

/**
 * Token único da API de leitura do ranking (`GET /api/ranking`), usado por
 * bots externos. Gerado na tela /sync pelo admin. O token do .env
 * (RANKING_API_TOKEN / SYNC_TOKEN) continua valendo como alternativa.
 */

export type RankingApiTokenRow = {
  token: string;
  created_at: string;
  last_seen_at: string | null;
};

export function rankingApiToken(): RankingApiTokenRow | null {
  return (
    queryOne<RankingApiTokenRow>(
      "SELECT token, created_at, last_seen_at FROM ranking_api_tokens WHERE id = 1",
    ) ?? null
  );
}

/** Gera um token novo e invalida o anterior. */
export function rotateRankingApiToken(userId: number | null): string {
  const token = `rank_${crypto.randomBytes(24).toString("hex")}`;
  const now = new Date().toISOString();
  execute(
    `INSERT INTO ranking_api_tokens (id, token, created_by, created_at, last_seen_at)
     VALUES (1, ?, ?, ?, NULL)
     ON CONFLICT(id) DO UPDATE SET
       token = excluded.token,
       created_by = excluded.created_by,
       created_at = excluded.created_at,
       last_seen_at = NULL`,
    token,
    userId,
    now,
  );
  return token;
}

export function revokeRankingApiToken(): void {
  execute("DELETE FROM ranking_api_tokens WHERE id = 1");
}

/** Confere o token recebido no header Bearer. Atualiza o último uso. */
export function resolveRankingApiToken(token: string): boolean {
  const value = String(token ?? "").trim();
  if (!value) return false;
  const row = queryOne<{ token: string }>(
    "SELECT token FROM ranking_api_tokens WHERE id = 1 AND token = ?",
    value,
  );
  if (!row) return false;
  execute(
    "UPDATE ranking_api_tokens SET last_seen_at = ? WHERE id = 1",
    new Date().toISOString(),
  );
  return true;
}
