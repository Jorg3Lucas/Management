import { execute, queryAll, queryOne } from "@/lib/db";

export type ArkeTab = {
  id: number;
  userId: number;
  name: string;
  createdAt: string;
};

type ArkeTabRow = {
  id: number;
  user_id: number;
  name: string;
  created_at: string;
};

function toTab(row: ArkeTabRow): ArkeTab {
  return { id: row.id, userId: row.user_id, name: row.name, createdAt: row.created_at };
}

export function listArkeTabs(userId: number): ArkeTab[] {
  return queryAll<ArkeTabRow>(
    "SELECT * FROM arke_tabs WHERE user_id = ? ORDER BY id ASC",
    userId,
  ).map(toTab);
}

export function getArkeTab(userId: number, tabId: number): ArkeTab | undefined {
  const row = queryOne<ArkeTabRow>(
    "SELECT * FROM arke_tabs WHERE id = ? AND user_id = ?",
    tabId,
    userId,
  );
  return row ? toTab(row) : undefined;
}

export function countArkeTabs(userId: number): number {
  const row = queryOne<{ total: number }>(
    "SELECT COUNT(*) AS total FROM arke_tabs WHERE user_id = ?",
    userId,
  );
  return row?.total ?? 0;
}

export function createArkeTab(userId: number, name: string): number {
  const result = execute(
    "INSERT INTO arke_tabs (user_id, name, created_at) VALUES (?, ?, ?)",
    userId,
    name,
    new Date().toISOString(),
  );
  return result.lastInsertRowid;
}

/** Cria a primeira aba da conta (nome = nome de exibição do usuário). */
export function ensureDefaultArkeTab(userId: number, name: string): number {
  const existing = queryOne<{ id: number }>(
    "SELECT id FROM arke_tabs WHERE user_id = ? ORDER BY id ASC LIMIT 1",
    userId,
  );
  if (existing) return existing.id;
  return createArkeTab(userId, name);
}
