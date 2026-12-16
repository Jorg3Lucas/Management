import { execute, queryAll, queryOne } from "@/lib/db";

export type WeekliesTab = {
  id: number;
  userId: number;
  name: string;
  createdAt: string;
};

type WeekliesTabRow = {
  id: number;
  user_id: number;
  name: string;
  created_at: string;
};

function toTab(row: WeekliesTabRow): WeekliesTab {
  return { id: row.id, userId: row.user_id, name: row.name, createdAt: row.created_at };
}

export function listWeekliesTabs(userId: number): WeekliesTab[] {
  return queryAll<WeekliesTabRow>(
    "SELECT * FROM weeklies_tabs WHERE user_id = ? ORDER BY id ASC",
    userId,
  ).map(toTab);
}

export function getWeekliesTab(userId: number, tabId: number): WeekliesTab | undefined {
  const row = queryOne<WeekliesTabRow>(
    "SELECT * FROM weeklies_tabs WHERE id = ? AND user_id = ?",
    tabId,
    userId,
  );
  return row ? toTab(row) : undefined;
}

export function countWeekliesTabs(userId: number): number {
  const row = queryOne<{ total: number }>(
    "SELECT COUNT(*) AS total FROM weeklies_tabs WHERE user_id = ?",
    userId,
  );
  return row?.total ?? 0;
}

export function createWeekliesTab(userId: number, name: string): number {
  const result = execute(
    "INSERT INTO weeklies_tabs (user_id, name, created_at) VALUES (?, ?, ?)",
    userId,
    name,
    new Date().toISOString(),
  );
  return result.lastInsertRowid;
}

/** Cria a primeira aba da conta (nome = nome de exibição do usuário). */
export function ensureDefaultWeekliesTab(userId: number, name: string): number {
  const existing = queryOne<{ id: number }>(
    "SELECT id FROM weeklies_tabs WHERE user_id = ? ORDER BY id ASC LIMIT 1",
    userId,
  );
  if (existing) return existing.id;
  return createWeekliesTab(userId, name);
}
