import { execute, queryAll } from "./db";
import { MAX_SLOT_MEMBERS, WORLD_BOSS_SLOT_KEYS } from "./world-boss-maps";

const VALID_KEYS = new Set(WORLD_BOSS_SLOT_KEYS);
const NAME_MAX = 40;

function cleanName(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
}

function cleanMembers(members: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const member of members) {
    const name = cleanName(member);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(name);
    if (cleaned.length === MAX_SLOT_MEMBERS) break;
  }
  return cleaned;
}

/** Escalação de todos os mapas do servidor, por chave do mapa. */
export function listSlotMembers(serverId: number): Map<string, string[]> {
  const rows = queryAll<{ slot_key: string; member_name: string }>(
    "SELECT slot_key, member_name FROM world_boss_distribution WHERE server_id = ? ORDER BY slot_key, position",
    serverId,
  );
  const map = new Map<string, string[]>();
  for (const row of rows) {
    const list = map.get(row.slot_key);
    if (list) list.push(row.member_name);
    else map.set(row.slot_key, [row.member_name]);
  }
  return map;
}

/**
 * Substitui os membros de um mapa/horário do servidor. Devolve a lista como
 * ficou salva (sem duplicados, no máximo 3) ou `null` se a chave não existir.
 */
export function saveSlotMembers(serverId: number, slotKey: string, members: string[]): string[] | null {
  if (!VALID_KEYS.has(slotKey)) return null;

  const cleaned = cleanMembers(members);
  const now = new Date().toISOString();

  execute("DELETE FROM world_boss_distribution WHERE server_id = ? AND slot_key = ?", serverId, slotKey);
  cleaned.forEach((member, position) => {
    execute(
      "INSERT INTO world_boss_distribution (server_id, slot_key, position, member_name, updated_at) VALUES (?, ?, ?, ?, ?)",
      serverId,
      slotKey,
      position,
      member,
      now,
    );
  });

  return cleaned;
}

/** Nomes conhecidos para sugerir no campo de membro (personagens do ranking do servidor). */
export function listMemberSuggestions(serverId: number, limit = 500): string[] {
  const rows = queryAll<{ name: string }>(
    "SELECT DISTINCT name FROM characters WHERE server_id = ? AND gone_at IS NULL ORDER BY name LIMIT ?",
    serverId,
    limit,
  );
  return rows.map((row) => row.name);
}
