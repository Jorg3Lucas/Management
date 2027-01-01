import { deleteCastleResourceEntryById } from "./castle-resources";
import { execute, queryAll, queryOne, transaction } from "./db";
import { normalizeSearch } from "./format";
import { DEFAULT_LOCALE, INTL_LOCALE, type Locale } from "./i18n/locales";
import { APP_TIMEZONE } from "./time";

/**
 * Distribuição semanal do vale, no formato da planilha EU11 Masterfile:
 * produção dos três vales menos custos fixos, dividida por coeficiente entre os clãs aliados.
 * Cada atividade (heist, altar, vale) vale 1/3 do pagamento da faixa.
 */

export const SALARY_TIERS = ["A", "B", "C", "D", "E"] as const;
export type SalaryTier = (typeof SALARY_TIERS)[number];

/** Peso de cada faixa — aba COEFFICIENT da planilha (D vale 2,5). */
export const DEFAULT_SALARY_WEIGHTS: Record<SalaryTier, number> = {
  A: 5,
  B: 4,
  C: 3,
  D: 2.5,
  E: 2,
};

/** Poder mínimo sugerido para cada faixa; editável por servidor. */
export const DEFAULT_SALARY_MIN_POWER: Record<SalaryTier, number> = {
  A: 500_000,
  B: 450_000,
  C: 390_000,
  D: 350_000,
  E: 0,
};

/** Os três vales da semana são fixos: só o valor da produção muda. */
export const SALARY_VALES = [
  { slot: 1, label: "Redmoon" },
  { slot: 2, label: "Snake" },
  { slot: 3, label: "Bicheon" },
] as const;

/** Teto de salário por membro na semana; o excedente é redistribuído aos demais. */
export const SALARY_MEMBER_CAP = 20_000_000;

/**
 * De onde sai o custo da semana: do vale (desconta da produção) ou do castelo
 * (pago por hora e não desconta do vale).
 */
export const SALARY_COST_SOURCES = [
  { value: "vale", label: "Vale" },
  { value: "castle", label: "Castelo" },
] as const;

export type SalaryCostSource = (typeof SALARY_COST_SOURCES)[number]["value"];

export function isSalaryCostSource(value: string): value is SalaryCostSource {
  return SALARY_COST_SOURCES.some((entry) => entry.value === value);
}

/** Atividades que contam presença; cada uma paga 1/3 da faixa. */
export const SALARY_ACTIVITIES = [
  { field: "heist", label: "Heist" },
  { field: "altar", label: "Altar" },
  { field: "vale", label: "Vale" },
] as const;

/** Percentuais que o membro pode escolher para cada pedra (regra do bot). */
export const SALARY_PERCENT_OPTIONS = [0, 25, 50, 75, 100] as const;

export function isValidSalaryPercent(value: unknown): value is number {
  return typeof value === "number" && (SALARY_PERCENT_OPTIONS as readonly number[]).includes(value);
}

export type SalaryVote = { yellowPercent: number; purplePercent: number; dsPercent: number };
export type SalaryVoteResult = ({ ok: true } & SalaryVote) | { ok: false; error: string };

/**
 * Valida o voto: amarela + roxa não podem passar de 100%; o resto é Darksteel.
 * Mesma regra de `src/core/salary-utils.js` do bot.
 */
export function normalizeSalaryVote(yellowPercent: unknown, purplePercent: unknown): SalaryVoteResult {
  const yellow = Number(yellowPercent);
  const purple = Number(purplePercent);
  if (!isValidSalaryPercent(yellow) || !isValidSalaryPercent(purple)) {
    return { ok: false, error: `Choose percentages from ${SALARY_PERCENT_OPTIONS.join("%, ")}%.` };
  }
  const total = yellow + purple;
  if (total > 100) {
    return { ok: false, error: `The sum (${total}%) exceeds 100%! Adjust the values.` };
  }
  return { ok: true, yellowPercent: yellow, purplePercent: purple, dsPercent: 100 - total };
}

export type SalaryBreakdown = {
  ok: true;
  salaryDs: number;
  yellowPercent: number;
  purplePercent: number;
  dsPercent: number;
  yellowValueDs: number;
  purpleValueDs: number;
  darksteelValueDs: number;
  yellow: StonePurchase;
  purple: StonePurchase;
  totalStones: number;
  totalClanPoints: number;
  spentDs: number;
  leftoverDs: number;
};

export type SalaryBreakdownResult = SalaryBreakdown | { ok: false; error: string };

/** Preço de compra das pedras na loja de clã: DS e pontos de clã por pedra. */
export const STONE_PRICES = {
  yellow: { ds: 2000, clanPoints: 160 },
  purple: { ds: 4500, clanPoints: 375 },
} as const;

export type StoneColor = keyof typeof STONE_PRICES;

export type StonePurchase = {
  stones: number;
  ds: number;
  clanPoints: number;
  /** Parte do valor que não fecha uma pedra inteira. */
  leftover: number;
};

/** Quantas pedras inteiras um valor de salário compra e quanto isso custa de fato. */
export function stonePurchase(value: number, color: StoneColor): StonePurchase {
  const price = STONE_PRICES[color];
  if (value <= 0) return { stones: 0, ds: 0, clanPoints: 0, leftover: 0 };
  const stones = Math.floor(value / price.ds);
  return {
    stones,
    ds: stones * price.ds,
    clanPoints: stones * price.clanPoints,
    leftover: value - stones * price.ds,
  };
}

/**
 * Salário em DS + voto (amarela/roxa) vira o pagamento real: pedras inteiras,
 * pontos de clã e o DS que sobra. Mesma conta de `computeSalaryBreakdown` do bot.
 */
export function salaryBreakdown(salaryDs: number, yellowPercent: unknown, purplePercent: unknown): SalaryBreakdownResult {
  const normalized = normalizeSalaryVote(yellowPercent, purplePercent);
  if (!normalized.ok) return normalized;

  const base = Math.max(0, Number(salaryDs) || 0);
  const yellowValueDs = (base * normalized.yellowPercent) / 100;
  const purpleValueDs = (base * normalized.purplePercent) / 100;
  const darksteelValueDs = (base * normalized.dsPercent) / 100;
  const yellow = stonePurchase(yellowValueDs, "yellow");
  const purple = stonePurchase(purpleValueDs, "purple");

  return {
    ...normalized,
    salaryDs: base,
    yellowValueDs,
    purpleValueDs,
    darksteelValueDs,
    yellow,
    purple,
    totalStones: yellow.stones + purple.stones,
    totalClanPoints: yellow.clanPoints + purple.clanPoints,
    spentDs: yellow.ds + purple.ds,
    leftoverDs: darksteelValueDs + yellow.leftover + purple.leftover,
  };
}

export function isSalaryTier(value: string): value is SalaryTier {
  return (SALARY_TIERS as readonly string[]).includes(value);
}

export type SalaryPeriodRow = {
  id: number;
  server_id: number;
  label: string | null;
  starts_on: string;
  ends_on: string;
  created_by: number | null;
  created_at: string;
};

export type SalaryPeriodSummaryRow = SalaryPeriodRow & {
  production: number;
  fixed_costs: number;
  members: number;
};

export type SalaryEntryRow = {
  id: number;
  period_id: number;
  kind: "production" | "fixed";
  slot: number | null;
  name: string;
  amount: number;
  source: SalaryCostSource;
  note: string | null;
  /** Lançamento espelhado na gestão do castelo (só custos pagos pelo castelo). */
  castle_entry_id: number | null;
  created_at: string;
};

export type SalaryTierSetting = {
  tier: SalaryTier;
  weight: number;
  minPower: number;
};

export type SalaryMemberRow = {
  character_id: number;
  name: string;
  clan: string | null;
  power_score: number;
  tier: SalaryTier;
  share_percent: number;
  attended_heist: number;
  attended_altar: number;
  attended_vale: number;
  yellow_percent: number;
  purple_percent: number;
  note: string | null;
  paid_at: string | null;
  team_name: string | null;
  team_color: string | null;
};

export type SalaryTierSummary = {
  tier: SalaryTier;
  weight: number;
  minPower: number;
  members: number;
  points: number;
  pool: number;
  salary: number;
};

export type SalarySummary = {
  production: number;
  /** Custos marcados como vale: são os que descontam da produção. */
  fixedCosts: number;
  /** Custos marcados como castelo: pagos por hora, não descontam do vale. */
  castleCosts: number;
  pool: number;
  totalWeight: number;
  base: number;
  tiers: SalaryTierSummary[];
  members: (SalaryMemberRow & { weight: number; attendedCount: number; salary: number })[];
  attended: number;
  preferences: { darksteel: number; stone: number };
  paid: number;
  leftover: number;
};

/** Data de hoje (AAAA-MM-DD) no fuso da app. */
function appToday(reference: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(reference);
}

/**
 * Semana do salário: começa na quinta e fecha na quarta seguinte, dia da guerra
 * do vale e do pagamento. A referência é o dia de hoje no fuso da app.
 */
export function salaryWeekRange(reference: Date = new Date()): { startsOn: string; endsOn: string } {
  const today = appToday(reference);

  // Quinta é o dia 4; recua até a quinta mais recente.
  const start = new Date(`${today}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 3) % 7));
  const end = new Date(start.getTime());
  end.setUTCDate(end.getUTCDate() + 6);

  return { startsOn: start.toISOString().slice(0, 10), endsOn: end.toISOString().slice(0, 10) };
}

/** "2026-11-03" → "03/11" — datas de semana são só dia, sem fuso. */
export function shortDay(value: string, locale: Locale = DEFAULT_LOCALE): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(`${value}T00:00:00Z`));
}

export function periodTitle(
  period: Pick<SalaryPeriodRow, "label" | "starts_on" | "ends_on">,
  locale: Locale = DEFAULT_LOCALE,
): string {
  const range = `${shortDay(period.starts_on, locale)} – ${shortDay(period.ends_on, locale)}`;
  return period.label ? `${period.label} (${range})` : range;
}

export function listSalaryPeriods(serverId: number, limit = 24): SalaryPeriodSummaryRow[] {
  return queryAll<SalaryPeriodSummaryRow>(
    `SELECT p.*,
            (SELECT COALESCE(SUM(e.amount), 0) FROM salary_entries e
              WHERE e.period_id = p.id AND e.kind = 'production') AS production,
            (SELECT COALESCE(SUM(e.amount), 0) FROM salary_entries e
              WHERE e.period_id = p.id AND e.kind = 'fixed' AND e.source = 'vale') AS fixed_costs,
            (SELECT COUNT(*) FROM salary_members m
              JOIN characters c ON c.id = m.character_id AND c.server_id = p.server_id AND c.gone_at IS NULL
              JOIN clan_relations r ON r.server_id = c.server_id AND r.clan_id = c.clan_id AND r.stance = 'ally'
              WHERE m.period_id = p.id) AS members
     FROM salary_periods p
     WHERE p.server_id = ?
     ORDER BY p.starts_on DESC, p.id DESC
     LIMIT ?`,
    serverId,
    limit,
  );
}

export function getSalaryPeriod(id: number): SalaryPeriodRow | undefined {
  return queryOne<SalaryPeriodRow>("SELECT * FROM salary_periods WHERE id = ?", id);
}

export function createSalaryPeriod(input: {
  serverId: number;
  label: string | null;
  startsOn: string;
  endsOn: string;
  userId?: number | null;
}): number {
  const result = execute(
    `INSERT INTO salary_periods (server_id, label, starts_on, ends_on, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    input.serverId,
    input.label,
    input.startsOn,
    input.endsOn,
    input.userId ?? null,
    new Date().toISOString(),
  );
  return result.lastInsertRowid;
}

export function deleteSalaryPeriod(periodId: number): void {
  // O espelho do custo do castelo não tem FK: some junto com a semana.
  const links = queryAll<{ castle_entry_id: number }>(
    "SELECT castle_entry_id FROM salary_entries WHERE period_id = ? AND castle_entry_id IS NOT NULL",
    periodId,
  );

  execute("DELETE FROM salary_periods WHERE id = ?", periodId);
  for (const link of links) deleteCastleResourceEntryById(link.castle_entry_id);
}

export function salaryEntries(periodId: number, kind: "production" | "fixed"): SalaryEntryRow[] {
  return queryAll<SalaryEntryRow>(
    "SELECT * FROM salary_entries WHERE period_id = ? AND kind = ? ORDER BY COALESCE(slot, 9) ASC, amount DESC, id ASC",
    periodId,
    kind,
  );
}

/** Os três espaços de vale da semana, na ordem 1–3 (vazio quando ainda não lançado). */
export function salaryValeEntries(periodId: number): (SalaryEntryRow | undefined)[] {
  const rows = queryAll<SalaryEntryRow>(
    "SELECT * FROM salary_entries WHERE period_id = ? AND kind = 'production' ORDER BY slot ASC, id ASC",
    periodId,
  );
  const bySlot = new Map(rows.map((row) => [row.slot ?? 0, row]));
  return SALARY_VALES.map((vale) => bySlot.get(vale.slot));
}

/** Grava o vale no espaço dele; sem valor, o espaço fica vazio. */
export function setSalaryProductionSlot(input: {
  periodId: number;
  slot: number;
  name: string;
  amount: number | null;
}): void {
  transaction(() => {
    execute(
      "DELETE FROM salary_entries WHERE period_id = ? AND kind = 'production' AND slot = ?",
      input.periodId,
      input.slot,
    );
    if (input.amount === null || input.amount <= 0) return;
    execute(
      `INSERT INTO salary_entries (period_id, kind, slot, name, amount, note, created_at)
       VALUES (?, 'production', ?, ?, ?, NULL, ?)`,
      input.periodId,
      input.slot,
      input.name,
      input.amount,
      new Date().toISOString(),
    );
  });
}

export function addSalaryEntry(input: {
  periodId: number;
  kind: "production" | "fixed";
  name: string;
  amount: number;
  source?: SalaryCostSource;
  note?: string | null;
  slot?: number | null;
}): number {
  const result = execute(
    `INSERT INTO salary_entries (period_id, kind, slot, name, amount, source, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    input.periodId,
    input.kind,
    input.slot ?? null,
    input.name,
    input.amount,
    input.source ?? "vale",
    input.note ?? null,
    new Date().toISOString(),
  );
  return result.lastInsertRowid;
}

export function getSalaryEntry(id: number): SalaryEntryRow | undefined {
  return queryOne<SalaryEntryRow>("SELECT * FROM salary_entries WHERE id = ?", id);
}

export function deleteSalaryEntry(id: number): void {
  const row = queryOne<{ castle_entry_id: number | null }>(
    "SELECT castle_entry_id FROM salary_entries WHERE id = ?",
    id,
  );

  execute("DELETE FROM salary_entries WHERE id = ?", id);
  if (row?.castle_entry_id) deleteCastleResourceEntryById(row.castle_entry_id);
}

/** Guarda no custo da semana o lançamento criado na gestão do castelo. */
export function attachSalaryCastleEntry(entryId: number, castleEntryId: number): void {
  execute("UPDATE salary_entries SET castle_entry_id = ? WHERE id = ?", castleEntryId, entryId);
}

/** Faixa sugerida pelo poder, respeitando os poderes mínimos configurados. */
export function tierForPower(power: number, tiers?: SalaryTierSetting[]): SalaryTier {
  const settings =
    tiers ??
    SALARY_TIERS.map((tier) => ({
      tier,
      weight: DEFAULT_SALARY_WEIGHTS[tier],
      minPower: DEFAULT_SALARY_MIN_POWER[tier],
    }));

  const sorted = [...settings].sort(
    (a, b) => b.minPower - a.minPower || SALARY_TIERS.indexOf(a.tier) - SALARY_TIERS.indexOf(b.tier),
  );
  for (const setting of sorted) {
    if (power >= setting.minPower) return setting.tier;
  }
  return sorted[sorted.length - 1]?.tier ?? "E";
}

/** Coeficientes do servidor; cria as faixas padrão na primeira leitura. */
export function salaryTiers(serverId: number): SalaryTierSetting[] {
  for (const tier of SALARY_TIERS) {
    execute(
      "INSERT OR IGNORE INTO salary_tiers (server_id, tier, weight, min_power) VALUES (?, ?, ?, ?)",
      serverId,
      tier,
      DEFAULT_SALARY_WEIGHTS[tier],
      DEFAULT_SALARY_MIN_POWER[tier],
    );
  }

  const rows = queryAll<{ tier: string; weight: number; min_power: number }>(
    "SELECT tier, weight, min_power FROM salary_tiers WHERE server_id = ?",
    serverId,
  );
  const settings = new Map(rows.map((row) => [row.tier, row]));
  return SALARY_TIERS.map((tier) => {
    const row = settings.get(tier);
    return {
      tier,
      weight: row?.weight ?? DEFAULT_SALARY_WEIGHTS[tier],
      minPower: row?.min_power ?? DEFAULT_SALARY_MIN_POWER[tier],
    };
  });
}

export function setSalaryTier(serverId: number, tier: SalaryTier, weight: number, minPower: number): void {
  execute(
    `INSERT INTO salary_tiers (server_id, tier, weight, min_power)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(server_id, tier) DO UPDATE SET weight = excluded.weight, min_power = excluded.min_power`,
    serverId,
    tier,
    weight,
    Math.max(0, Math.round(minPower)),
  );
}

/**
 * Poder usado no salário: o maior já registrado para o jogador no histórico,
 * nunca abaixo do poder atual. Quem caiu de poder mantém a faixa conquistada.
 */
const SALARY_POWER = `MAX(c.power_score, COALESCE((SELECT MAX(ph.power_score) FROM power_history ph WHERE ph.character_id = c.id), 0))`;

/**
 * Tira do elenco quem não está mais no servidor da semana: personagem que não
 * existe mais, que foi para outro servidor ou que está fora dos clãs aliados.
 */
function pruneSalaryMembersWhere(scope: "period" | "server", id: number): number {
  const filter =
    scope === "period"
      ? "period_id = ?"
      : "period_id IN (SELECT sp.id FROM salary_periods sp WHERE sp.server_id = ?)";

  return execute(
    `DELETE FROM salary_members
     WHERE ${filter}
       AND NOT EXISTS (
         SELECT 1
         FROM characters c
         JOIN salary_periods bp ON bp.id = salary_members.period_id
         JOIN clan_relations r
           ON r.server_id = c.server_id AND r.clan_id = c.clan_id AND r.stance = 'ally'
         WHERE c.id = salary_members.character_id AND c.server_id = bp.server_id
           AND c.gone_at IS NULL
       )`,
    id,
  ).changes;
}

/** Limpa o elenco de uma semana, para ela nunca pagar quem saiu do servidor. */
export function pruneSalaryMembers(periodId: number): number {
  return pruneSalaryMembersWhere("period", periodId);
}

/** Limpa os elencos de todas as semanas do servidor depois de uma sincronização. */
export function pruneServerSalaryMembers(serverId: number): number {
  return pruneSalaryMembersWhere("server", serverId);
}

export function salaryMembers(periodId: number): SalaryMemberRow[] {
  pruneSalaryMembers(periodId);
  return queryAll<SalaryMemberRow>(
    `SELECT m.character_id,
            c.name,
            c.clan,
            ${SALARY_POWER} AS power_score,
            m.tier,
            m.share_percent,
            m.attended_heist,
            m.attended_altar,
            m.attended_vale,
            m.yellow_percent,
            m.purple_percent,
            m.note,
            m.paid_at,
            COALESCE(ti.name, t.name) AS team_name,
            COALESCE(ti.color, t.color) AS team_color
     FROM salary_members m
     JOIN characters c ON c.id = m.character_id
     LEFT JOIN clan_teams ct ON ct.server_id = c.server_id AND ct.clan_id = c.clan_id
     LEFT JOIN teams ti ON ti.id = c.team_id
     LEFT JOIN teams t ON t.id = ct.team_id
     WHERE m.period_id = ?
     ORDER BY power_score DESC, c.name COLLATE NOCASE ASC`,
    periodId,
  );
}

/**
 * Adiciona personagens aliados do servidor ao elenco, já na faixa do poder mínimo configurado.
 * As presenças começam vazias: o admin marca heist, altar e vale depois.
 */
export function addSalaryMembers(periodId: number, serverId: number, characterIds: number[]): number {
  const ids = Array.from(new Set(characterIds.filter((id) => Number.isInteger(id) && id > 0))).slice(0, 300);
  if (ids.length === 0) return 0;

  const placeholders = ids.map(() => "?").join(",");
  const tiers = salaryTiers(serverId);
  const rows = queryAll<{ id: number; power_score: number }>(
    `SELECT c.id, ${SALARY_POWER} AS power_score
     FROM characters c
     JOIN clan_relations r ON r.server_id = c.server_id AND r.clan_id = c.clan_id AND r.stance = 'ally'
     WHERE c.server_id = ? AND c.gone_at IS NULL AND c.id IN (${placeholders})`,
    serverId,
    ...ids,
  );
  if (rows.length === 0) return 0;

  const now = new Date().toISOString();
  return transaction(() => {
    let added = 0;
    for (const row of rows) {
      added += execute(
        `INSERT OR IGNORE INTO salary_members
           (period_id, character_id, tier, share_percent, attended_heist, attended_altar, attended_vale, preference, yellow_percent, purple_percent, updated_at)
         VALUES (?, ?, ?, 100, 0, 0, 0, 'darksteel', 0, 0, ?)`,
        periodId,
        row.id,
        tierForPower(row.power_score, tiers),
        now,
      ).changes;
    }
    return added;
  });
}

/**
 * Coloca no elenco todos os jogadores dos clãs aliados do servidor de uma vez,
 * já na faixa do poder de cada um e com as presenças vazias.
 */
export function addAlliedSalaryMembers(periodId: number, serverId: number): number {
  const ids = queryAll<{ id: number }>(
    `SELECT c.id
     FROM characters c
     JOIN clan_relations r ON r.server_id = c.server_id AND r.clan_id = c.clan_id AND r.stance = 'ally'
     WHERE c.server_id = ? AND c.gone_at IS NULL
     ORDER BY c.power_score DESC, c.name COLLATE NOCASE ASC
     LIMIT 300`,
    serverId,
  ).map((row) => row.id);

  return addSalaryMembers(periodId, serverId, ids);
}

/**
 * Reaplica a faixa de cada membro do elenco pelo poder atual e pelos poderes
 * mínimos configurados no servidor. Devolve quantos jogadores mudaram de faixa.
 */
export function recalculateSalaryMemberTiers(
  periodId: number,
  serverId: number,
): { changed: number; total: number } {
  const tiers = salaryTiers(serverId);
  const rows = queryAll<{ character_id: number; tier: string; power_score: number }>(
    `SELECT m.character_id, m.tier, ${SALARY_POWER} AS power_score
     FROM salary_members m
     JOIN characters c ON c.id = m.character_id
     WHERE m.period_id = ?`,
    periodId,
  );

  const now = new Date().toISOString();
  return transaction(() => {
    let changed = 0;
    for (const row of rows) {
      const tier = tierForPower(row.power_score, tiers);
      if (tier === row.tier) continue;
      changed += execute(
        "UPDATE salary_members SET tier = ?, updated_at = ? WHERE period_id = ? AND character_id = ?",
        tier,
        now,
        periodId,
        row.character_id,
      ).changes;
    }
    return { changed, total: rows.length };
  });
}

/**
 * Reaplica a faixa dos membros de todas as semanas ainda em aberto (as que não
 * terminaram) usando o poder máximo já registrado de cada jogador.
 */
export function recalculateOpenSalaryTiers(): { periods: number; changed: number; total: number } {
  const open = queryAll<{ id: number; server_id: number }>(
    "SELECT id, server_id FROM salary_periods WHERE ends_on >= ? ORDER BY starts_on ASC, id ASC",
    appToday(),
  );

  let changed = 0;
  let total = 0;
  for (const period of open) {
    const result = recalculateSalaryMemberTiers(period.id, period.server_id);
    changed += result.changed;
    total += result.total;
  }

  return { periods: open.length, changed, total };
}

export function updateSalaryMember(input: {
  periodId: number;
  characterId: number;
  tier: SalaryTier;
  sharePercent: number;
  attendedHeist: boolean;
  attendedAltar: boolean;
  attendedVale: boolean;
  yellowPercent: number;
  purplePercent: number;
}): boolean {
  const vote = normalizeSalaryVote(input.yellowPercent, input.purplePercent);
  if (!vote.ok) return false;
  const result = execute(
    `UPDATE salary_members
     SET tier = ?, share_percent = ?, attended_heist = ?, attended_altar = ?, attended_vale = ?,
         yellow_percent = ?, purple_percent = ?, updated_at = ?
     WHERE period_id = ? AND character_id = ?`,
    input.tier,
    Math.max(0, Math.min(100, Math.round(input.sharePercent))),
    input.attendedHeist ? 1 : 0,
    input.attendedAltar ? 1 : 0,
    input.attendedVale ? 1 : 0,
    vote.yellowPercent,
    vote.purplePercent,
    new Date().toISOString(),
    input.periodId,
    input.characterId,
  );
  return result.changes > 0;
}

/** Grava só o voto de pedras de um membro (usado pela ponte em tempo real do bot). */
export function updateSalaryMemberVote(
  periodId: number,
  characterId: number,
  yellowPercent: number,
  purplePercent: number,
): boolean {
  const vote = normalizeSalaryVote(yellowPercent, purplePercent);
  if (!vote.ok) return false;
  return (
    execute(
      "UPDATE salary_members SET yellow_percent = ?, purple_percent = ?, updated_at = ? WHERE period_id = ? AND character_id = ?",
      vote.yellowPercent,
      vote.purplePercent,
      new Date().toISOString(),
      periodId,
      characterId,
    ).changes > 0
  );
}

/**
 * Dados de um membro do elenco para o evento em tempo real (nome, voto de
 * pedras e a quinta da semana) — usados para o bot refletir edições do painel.
 */
export function salaryMemberVoteInfo(
  periodId: number,
  characterId: number,
): { name: string; yellowPercent: number; purplePercent: number; week: string } | null {
  const row = queryOne<{
    name: string;
    yellow_percent: number;
    purple_percent: number;
    starts_on: string;
  }>(
    `SELECT c.name, m.yellow_percent, m.purple_percent, p.starts_on
     FROM salary_members m
     JOIN characters c ON c.id = m.character_id
     JOIN salary_periods p ON p.id = m.period_id
     WHERE m.period_id = ? AND m.character_id = ?`,
    periodId,
    characterId,
  );
  if (!row) return null;
  return {
    name: row.name,
    yellowPercent: row.yellow_percent,
    purplePercent: row.purple_percent,
    week: row.starts_on,
  };
}

/** Tolerância do casamento aproximado de nome (mesma do bot: 60%). */
export const SALARY_FUZZY_SIMILARITY_MIN = 0.6;

/**
 * Chave de comparação de nome no estilo do bot (`cleanNickname`): sem acentos,
 * maiúsculas, espaços, pontuação, símbolos decorativos e caracteres invisíveis.
 * Nomes do MIR4 costumam vir com enfeites que não fazem parte do nome.
 */
function salaryNameKey(value: string): string {
  return normalizeSearch(value)
    .normalize("NFKC")
    .replace(/[\u0489|[\](){}#\-–—:;"'`~!@$%^&*_+=<>?/\\,•·●○.,«»‹›★☆♡♥▪▫・§¶†‡※◆◇■□▲△▼▽♠♣♥♦✧✦🎵]/gu, "")
    .replace(/[\u2460-\u24FF\u25A0-\u25FF\u2600-\u26FF\u2700-\u27BF\u2B00-\u2BFF\u20DD-\u20E3\uFE00-\uFE0F]/g, "")
    .replace(/\p{Cf}+/gu, "")
    .replace(/\s+/g, "");
}

function levenshteinDistance(a: string, b: string): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

function salaryNameSimilarity(a: string, b: string): number {
  const longest = Math.max(a.length, b.length);
  if (longest === 0) return 0;
  return 1 - levenshteinDistance(a, b) / longest;
}

/**
 * Procura membros do elenco por nome: primeiro igualdade normalizada, depois
 * igualdade pela chave limpa e, por fim, casamento aproximado (Levenshtein)
 * para aceitar o nome que o bot do Discord manda (apelido do ranking).
 * No casamento aproximado, só volta o(s) mais parecido(s) acima da tolerância.
 */
export function findSalaryMembersByName(periodId: number, name: string): { character_id: number; name: string }[] {
  const term = normalizeSearch(name);
  if (!term) return [];
  const rows = queryAll<{ character_id: number; name: string }>(
    `SELECT m.character_id, c.name
     FROM salary_members m
     JOIN characters c ON c.id = m.character_id
     WHERE m.period_id = ?`,
    periodId,
  );
  const exact = rows.filter((row) => normalizeSearch(row.name) === term);
  if (exact.length > 0) return exact;

  const key = salaryNameKey(name);
  if (key.length < 2) return [];
  const cleaned = rows
    .map((row) => ({ row, key: salaryNameKey(row.name) }))
    .filter((entry) => entry.key.length > 0);
  const sameKey = cleaned.filter((entry) => entry.key === key);
  if (sameKey.length > 0) return sameKey.map((entry) => entry.row);

  let best = 0;
  let matches: { character_id: number; name: string }[] = [];
  for (const entry of cleaned) {
    const score = salaryNameSimilarity(key, entry.key);
    if (score < SALARY_FUZZY_SIMILARITY_MIN) continue;
    if (score > best + 1e-9) {
      best = score;
      matches = [entry.row];
    } else if (Math.abs(score - best) <= 1e-9) {
      matches.push(entry.row);
    }
  }
  return matches;
}

export function removeSalaryMember(periodId: number, characterId: number): void {
  execute("DELETE FROM salary_members WHERE period_id = ? AND character_id = ?", periodId, characterId);
}

/**
 * Alterna o pagamento de um membro do elenco. Devolve o novo estado ou null
 * quando o personagem não está nessa semana.
 */
export function toggleSalaryMemberPaid(periodId: number, characterId: number): boolean | null {
  const row = queryOne<{ paid_at: string | null }>(
    "SELECT paid_at FROM salary_members WHERE period_id = ? AND character_id = ?",
    periodId,
    characterId,
  );
  if (!row) return null;

  const paidAt = row.paid_at ? null : new Date().toISOString();
  execute(
    "UPDATE salary_members SET paid_at = ? WHERE period_id = ? AND character_id = ?",
    paidAt,
    periodId,
    characterId,
  );
  return paidAt !== null;
}

/** Quantos clãs do servidor estão marcados como aliados. */
export function salaryAlliedClans(serverId: number): number {
  return (
    queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM clan_relations WHERE server_id = ? AND stance = 'ally'",
      serverId,
    )?.total ?? 0
  );
}

export type SalaryCandidateRow = {
  id: number;
  name: string;
  clan: string | null;
  power_score: number;
  team_name: string | null;
  team_color: string | null;
};

/**
 * Jogadores aliados do servidor já vinculados a um clã aliado.
 *
 * A busca é feita em JS com `normalizeSearch` porque o LIKE do SQLite só ignora
 * caixa em ASCII: "jose" não acharia "José". O elenco de um servidor é pequeno,
 * então vale mais acertar a busca do que empurrar o filtro para o SQL.
 */
export function salaryCandidates(
  serverId: number,
  search: string,
  limit = 200,
): SalaryCandidateRow[] {
  const rows = queryAll<SalaryCandidateRow>(
    `SELECT c.id, c.name, c.clan, ${SALARY_POWER} AS power_score,
            COALESCE(ti.name, t.name) AS team_name, COALESCE(ti.color, t.color) AS team_color
     FROM characters c
     JOIN clan_relations r ON r.server_id = c.server_id AND r.clan_id = c.clan_id AND r.stance = 'ally'
     LEFT JOIN clan_teams ct ON ct.server_id = c.server_id AND ct.clan_id = c.clan_id
     LEFT JOIN teams ti ON ti.id = c.team_id
     LEFT JOIN teams t ON t.id = ct.team_id
     WHERE c.server_id = ? AND c.gone_at IS NULL
     ORDER BY power_score DESC, c.name COLLATE NOCASE ASC`,
    serverId,
  );

  const term = normalizeSearch(search);
  const matches = term
    ? rows.filter(
        (row) => normalizeSearch(row.name).includes(term) || normalizeSearch(row.clan ?? "").includes(term),
      )
    : rows;

  return matches.slice(0, limit);
}

/** Personagens aliados do servidor no time, somando vínculo por clã e vínculo individual. */
function teamCharacterIds(serverId: number, teamId: number, limit = 300): number[] {
  return queryAll<{ id: number }>(
    `SELECT c.id
     FROM characters c
     JOIN clan_relations r ON r.server_id = c.server_id AND r.clan_id = c.clan_id AND r.stance = 'ally'
     LEFT JOIN clan_teams ct ON ct.server_id = c.server_id AND ct.clan_id = c.clan_id
     WHERE c.server_id = ? AND c.gone_at IS NULL AND COALESCE(c.team_id, ct.team_id) = ?
     ORDER BY c.power_score DESC
     LIMIT ?`,
    serverId,
    teamId,
    limit,
  ).map((row) => row.id);
}

/**
 * Fecha as contas da semana: prêmio, coeficientes e salário de cada membro.
 * Cada presença (heist, altar, vale) vale 1/3 do pagamento da faixa.
 */
export function salarySummary(periodId: number, tiers: SalaryTierSetting[]): SalarySummary {
  const production =
    queryOne<{ total: number }>(
      "SELECT COALESCE(SUM(amount), 0) AS total FROM salary_entries WHERE period_id = ? AND kind = 'production'",
      periodId,
    )?.total ?? 0;

  // Só o custo pago pelo vale desconta da produção; o do castelo é pago por hora
  // e fica fora da conta do salário.
  const fixedCosts =
    queryOne<{ total: number }>(
      "SELECT COALESCE(SUM(amount), 0) AS total FROM salary_entries WHERE period_id = ? AND kind = 'fixed' AND source = 'vale'",
      periodId,
    )?.total ?? 0;

  const castleCosts =
    queryOne<{ total: number }>(
      "SELECT COALESCE(SUM(amount), 0) AS total FROM salary_entries WHERE period_id = ? AND kind = 'fixed' AND source = 'castle'",
      periodId,
    )?.total ?? 0;

  const pool = production - fixedCosts;
  const weightByTier = new Map(tiers.map((entry) => [entry.tier, entry.weight]));
  const members = salaryMembers(periodId).map((member) => ({
    ...member,
    attendedCount:
      (member.attended_heist === 1 ? 1 : 0) +
      (member.attended_altar === 1 ? 1 : 0) +
      (member.attended_vale === 1 ? 1 : 0),
  }));

  let totalWeight = 0;
  for (const member of members) {
    totalWeight += ((weightByTier.get(member.tier) ?? 0) * member.attendedCount) / 3;
  }

  const base = totalWeight > 0 ? pool / totalWeight : 0;

  const counts = new Map<SalaryTier, number>();
  const points = new Map<SalaryTier, number>();
  for (const member of members) {
    if (member.attendedCount === 0) continue;
    const weight = weightByTier.get(member.tier) ?? 0;
    counts.set(member.tier, (counts.get(member.tier) ?? 0) + 1);
    points.set(member.tier, (points.get(member.tier) ?? 0) + (weight * member.attendedCount) / 3);
  }

  const tierSummaries: SalaryTierSummary[] = tiers.map((entry) => {
    const count = counts.get(entry.tier) ?? 0;
    const tierPoints = points.get(entry.tier) ?? 0;
    return {
      tier: entry.tier,
      weight: entry.weight,
      minPower: entry.minPower,
      members: count,
      points: tierPoints,
      pool: totalWeight > 0 ? (pool * tierPoints) / totalWeight : 0,
      salary: entry.weight * base,
    };
  });

  const preferences = { darksteel: 0, stone: 0 };
  for (const member of members) {
    if (member.attendedCount === 0) continue;
    const vote = normalizeSalaryVote(member.yellow_percent, member.purple_percent);
    preferences[vote.ok && vote.yellowPercent + vote.purplePercent > 0 ? "stone" : "darksteel"] += 1;
  }

  // Salário cheio: pontos do membro sobre os pontos de todos, sem penalidade.
  const pricedWeights = members.map((member) => {
    const weight = weightByTier.get(member.tier) ?? 0;
    const full =
      totalWeight > 0 && member.attendedCount > 0
        ? (pool * weight * member.attendedCount) / (3 * totalWeight)
        : 0;
    const penalty = 1 - Math.max(0, Math.min(100, member.share_percent)) / 100;
    return { ...member, weight, full, penalty };
  });

  const salaryById = new Map<number, number>(
    pricedWeights.map((member) => [member.character_id, member.full * (1 - member.penalty)]),
  );

  const fullSum = (list: typeof pricedWeights) => list.reduce((sum, member) => sum + member.full, 0);

  /** Reparte um valor entre os membros da lista, na proporção do salário cheio de cada um. */
  const spread = (amount: number, list: typeof pricedWeights) => {
    const weightSum = fullSum(list);
    if (amount <= 0 || weightSum <= 0) return;
    for (const member of list) {
      salaryById.set(
        member.character_id,
        (salaryById.get(member.character_id) ?? 0) + (amount * member.full) / weightSum,
      );
    }
  };

  // Penalidade: o percentual perdido sai do salário do membro e vai para os
  // demais que não têm penalidade, na mesma proporção dos pontos.
  const penalized = pricedWeights.filter((member) => member.full > 0 && member.penalty > 0);
  const penaltyPool = penalized.reduce((sum, member) => sum + member.full * member.penalty, 0);
  const clean = pricedWeights.filter((member) => member.full > 0 && member.penalty === 0);
  spread(penaltyPool, clean);

  // Teto por membro: quem passaria do limite recebe o limite e o excedente
  // volta para os demais que ainda estão abaixo dele.
  const cappedIds = new Set<number>();
  for (;;) {
    let surplus = 0;
    for (const member of pricedWeights) {
      if (cappedIds.has(member.character_id)) continue;
      const value = salaryById.get(member.character_id) ?? 0;
      if (value <= SALARY_MEMBER_CAP) continue;
      salaryById.set(member.character_id, SALARY_MEMBER_CAP);
      cappedIds.add(member.character_id);
      surplus += value - SALARY_MEMBER_CAP;
    }
    if (surplus <= 0) break;

    const eligible = pricedWeights.filter(
      (member) => !cappedIds.has(member.character_id) && member.full > 0,
    );
    if (eligible.length === 0) break;
    spread(surplus, eligible);
  }

  const priced = pricedWeights.map(({ full, penalty, weight, ...member }) => ({
    ...member,
    weight,
    salary: Math.floor(salaryById.get(member.character_id) ?? 0),
  }));

  const paid = priced.reduce((sum, member) => sum + member.salary, 0);

  return {
    production,
    fixedCosts,
    castleCosts,
    pool,
    totalWeight,
    base,
    tiers: tierSummaries,
    members: priced,
    attended: members.filter((member) => member.attendedCount > 0).length,
    preferences,
    paid,
    leftover: pool - paid,
  };
}
