import crypto from "node:crypto";
import { execute, queryOne } from "./db";

/**
 * Token do bot do Discord por servidor. Cada cópia do bot tem o seu token
 * (`SALARY_BRIDGE_TOKEN` no `.env` do bot); o painel usa o token para saber
 * de qual servidor veio o voto/enquete. O admin gera/rotaciona o token em
 * `/salaries` (card "Bot do Discord").
 */

export type SalaryBotTokenRow = {
  server_id: number;
  token: string;
  created_at: string;
  last_seen_at: string | null;
};

export function salaryBotToken(serverId: number): SalaryBotTokenRow | null {
  return (
    queryOne<SalaryBotTokenRow>(
      "SELECT server_id, token, created_at, last_seen_at FROM salary_bot_tokens WHERE server_id = ?",
      serverId,
    ) ?? null
  );
}

/** Gera um token novo e invalida o anterior do servidor. */
export function rotateSalaryBotToken(serverId: number, userId: number | null): string {
  const token = `sbot_${crypto.randomBytes(24).toString("hex")}`;
  const now = new Date().toISOString();
  execute("DELETE FROM salary_bot_tokens WHERE server_id = ?", serverId);
  execute(
    "INSERT INTO salary_bot_tokens (server_id, token, created_by, created_at) VALUES (?, ?, ?, ?)",
    serverId,
    token,
    userId,
    now,
  );
  return token;
}

export function revokeSalaryBotToken(serverId: number): void {
  execute("DELETE FROM salary_bot_tokens WHERE server_id = ?", serverId);
}

/** Resolve o servidor dono de um token de bot. Retorna null se o token não existe. */
export function resolveSalaryBotToken(token: string): { serverId: number; serverCode: string } | null {
  const value = String(token ?? "").trim();
  if (!value) return null;
  const row = queryOne<{ server_id: number; code: string }>(
    `SELECT t.server_id, s.code
     FROM salary_bot_tokens t
     JOIN servers s ON s.id = t.server_id
     WHERE t.token = ?`,
    value,
  );
  if (!row) return null;
  execute("UPDATE salary_bot_tokens SET last_seen_at = ? WHERE server_id = ?", new Date().toISOString(), row.server_id);
  return { serverId: row.server_id, serverCode: row.code };
}
