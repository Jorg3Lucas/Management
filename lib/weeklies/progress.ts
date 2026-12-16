import { execute, queryAll } from "@/lib/db";
import { weekliesCadenceOf, weekliesPeriodKey } from "./catalog";

/** Keys already checked in the tab for the current period. */
export function getWeekliesProgress(tabId: number): Set<string> {
  const rows = queryAll<{ item_key: string; period_key: string }>(
    "SELECT item_key, period_key FROM weeklies_checks WHERE tab_id = ?",
    tabId,
  );
  const done = new Set<string>();
  const cache = new Map<string, string>();
  for (const row of rows) {
    const cadence = weekliesCadenceOf(row.item_key);
    if (!cadence) continue;
    let current = cache.get(cadence);
    if (!current) {
      current = weekliesPeriodKey(cadence);
      cache.set(cadence, current);
    }
    if (row.period_key === current) done.add(row.item_key);
  }
  return done;
}

export function setWeekliesCheck(tabId: number, itemKey: string, checked: boolean): boolean {
  const cadence = weekliesCadenceOf(itemKey);
  if (!cadence) return false;
  const period = weekliesPeriodKey(cadence);
  if (checked) {
    execute(
      `INSERT INTO weeklies_checks (tab_id, item_key, period_key, checked_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(tab_id, item_key, period_key) DO UPDATE SET checked_at = excluded.checked_at`,
      tabId,
      itemKey,
      period,
      new Date().toISOString(),
    );
  } else {
    execute(
      "DELETE FROM weeklies_checks WHERE tab_id = ? AND item_key = ? AND period_key = ?",
      tabId,
      itemKey,
      period,
    );
  }
  return true;
}
