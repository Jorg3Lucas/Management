import { EventEmitter } from "node:events";
import { execute, queryAll, queryOne, transaction } from "./db";
import {
  findSalaryMembersByName,
  normalizeSalaryVote,
  updateSalaryMemberVote,
  SALARY_PERCENT_OPTIONS,
} from "./salaries";

/**
 * Ponte em tempo real do salário entre o bot do Discord e o painel.
 *
 * O bot emite `salaryEvents` (`vote`, `poll`, `votes-reset`) e manda cada
 * evento para `POST /api/salary/votes` e `POST /api/salary/poll`. Aqui o voto é
 * validado com as mesmas regras, gravado no elenco da semana (quando o nome do
 * personagem bate) e reemitido pelo SSE em `/api/salary/events` para todas as
 * telas abertas do painel.
 */

export type SalaryRealtimeEvent =
  | { type: "vote"; week: string; userId: string; userName: string; rankedName: string | null; yellowPercent: number; purplePercent: number; dsPercent: number; matched: number }
  | { type: "poll"; status: string; week: string; pollClosesAt: string | null }
  | { type: "votes-reset"; week: string; count: number }
  | { type: "member-update"; periodId: number; characterId: number };

const globalForSalaryEvents = globalThis as unknown as { __salaryEvents?: EventEmitter };

export function salaryEvents(): EventEmitter {
  globalForSalaryEvents.__salaryEvents ??= new EventEmitter();
  const emitter = globalForSalaryEvents.__salaryEvents;
  emitter.setMaxListeners(0);
  return emitter;
}

export function emitSalaryEvent(event: SalaryRealtimeEvent): void {
  salaryEvents().emit("event", event);
}

export type SalaryPollState = {
  status: "open" | "closed";
  week: string | null;
  pollClosesAt: string | null;
  updatedAt: string;
};

export function getSalaryPollState(): SalaryPollState {
  const row = queryOne<{
    status: string;
    week: string | null;
    poll_closes_at: string | null;
    updated_at: string;
  }>("SELECT status, week, poll_closes_at, updated_at FROM salary_poll_state WHERE id = 1");
  return {
    status: row?.status === "open" ? "open" : "closed",
    week: row?.week ?? null,
    pollClosesAt: row?.poll_closes_at ?? null,
    updatedAt: row?.updated_at ?? new Date().toISOString(),
  };
}

function savePollState(state: { status: "open" | "closed"; week: string | null; pollClosesAt: string | null }): void {
  execute(
    `INSERT INTO salary_poll_state (id, status, week, poll_closes_at, updated_at)
     VALUES (1, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       status = excluded.status,
       week = excluded.week,
       poll_closes_at = excluded.poll_closes_at,
       updated_at = excluded.updated_at`,
    state.status,
    state.week,
    state.pollClosesAt,
    new Date().toISOString(),
  );
}

export type SalaryPollVote = {
  userId: string;
  userName: string | null;
  rankedName: string | null;
  yellowPercent: number;
  purplePercent: number;
  dsPercent: number;
  updatedAt: string;
};

export function salaryPollVotes(week: string): SalaryPollVote[] {
  return queryAll<{
    discord_user_id: string;
    user_name: string | null;
    ranked_name: string | null;
    yellow_percent: number;
    purple_percent: number;
    ds_percent: number;
    updated_at: string;
  }>("SELECT * FROM salary_poll_votes WHERE week = ? ORDER BY updated_at DESC", week).map((row) => ({
    userId: row.discord_user_id,
    userName: row.user_name,
    rankedName: row.ranked_name,
    yellowPercent: row.yellow_percent,
    purplePercent: row.purple_percent,
    dsPercent: row.ds_percent,
    updatedAt: row.updated_at,
  }));
}

/** Aplica o voto recebido do bot no elenco das semanas com a mesma quinta. */
function applyVoteToRoster(week: string, names: string[], yellowPercent: number, purplePercent: number): number {
  const periods = queryAll<{ id: number }>(
    "SELECT id FROM salary_periods WHERE starts_on = ?",
    week,
  );
  let matched = 0;
  for (const period of periods) {
    const seen = new Set<number>();
    for (const name of names) {
      if (!name) continue;
      for (const member of findSalaryMembersByName(period.id, name)) {
        if (seen.has(member.character_id)) continue;
        seen.add(member.character_id);
        if (updateSalaryMemberVote(period.id, member.character_id, yellowPercent, purplePercent)) {
          matched += 1;
          emitSalaryEvent({
            type: "member-update",
            periodId: period.id,
            characterId: member.character_id,
          });
        }
      }
    }
  }
  return matched;
}

export type BotVoteInput = {
  userId: string;
  userName?: string | null;
  displayName?: string | null;
  rankedName?: string | null;
  yellowPercent: unknown;
  purplePercent: unknown;
  week?: string | null;
};

export function applyBotVote(
  input: BotVoteInput,
): { ok: true; week: string; matched: number } | { ok: false; error: string } {
  const userId = String(input.userId ?? "").trim();
  if (!userId) return { ok: false, error: "userId is required." };

  const vote = normalizeSalaryVote(Number(input.yellowPercent), Number(input.purplePercent));
  if (!vote.ok) return vote;

  const week = String(input.week ?? "").trim() || getSalaryPollState().week || currentWeekKey();
  const userName = String(input.userName ?? input.displayName ?? "").trim() || null;
  const rankedName = String(input.rankedName ?? "").trim() || null;
  const now = new Date().toISOString();

  transaction(() => {
    execute(
      `INSERT INTO salary_poll_votes
         (week, discord_user_id, user_name, ranked_name, yellow_percent, purple_percent, ds_percent, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(week, discord_user_id) DO UPDATE SET
         user_name = excluded.user_name,
         ranked_name = excluded.ranked_name,
         yellow_percent = excluded.yellow_percent,
         purple_percent = excluded.purple_percent,
         ds_percent = excluded.ds_percent,
         updated_at = excluded.updated_at`,
      week,
      userId,
      userName,
      rankedName,
      vote.yellowPercent,
      vote.purplePercent,
      vote.dsPercent,
      now,
    );
  });

  const matched = applyVoteToRoster(
    week,
    [rankedName ?? "", userName ?? ""],
    vote.yellowPercent,
    vote.purplePercent,
  );

  emitSalaryEvent({
    type: "vote",
    week,
    userId,
    userName: userName ?? "",
    rankedName,
    yellowPercent: vote.yellowPercent,
    purplePercent: vote.purplePercent,
    dsPercent: vote.dsPercent,
    matched,
  });

  return { ok: true, week, matched };
}

export function applyPollStatus(input: {
  status?: unknown;
  week?: unknown;
  pollClosesAt?: unknown;
}): { status: "open" | "closed"; week: string; pollClosesAt: string | null } {
  const status = String(input.status ?? "").toLowerCase() === "open" ? "open" : "closed";
  const week = String(input.week ?? "").trim() || getSalaryPollState().week || currentWeekKey();
  const pollClosesAt = input.pollClosesAt ? String(input.pollClosesAt) : null;
  savePollState({ status, week, pollClosesAt });
  emitSalaryEvent({ type: "poll", status, week, pollClosesAt });
  return { status, week, pollClosesAt };
}

/** Volta todos os votos da semana para 100% Darksteel (0% de pedra). */
export function resetSalaryVotes(weekInput?: unknown): number {
  const week = String(weekInput ?? "").trim() || getSalaryPollState().week || currentWeekKey();
  const periods = queryAll<{ id: number }>("SELECT id FROM salary_periods WHERE starts_on = ?", week);
  let count = 0;

  transaction(() => {
    for (const period of periods) {
      count += execute(
        "UPDATE salary_members SET yellow_percent = 0, purple_percent = 0, updated_at = ? WHERE period_id = ? AND (yellow_percent <> 0 OR purple_percent <> 0)",
        new Date().toISOString(),
        period.id,
      ).changes;
    }
    execute(
      "UPDATE salary_poll_votes SET yellow_percent = 0, purple_percent = 0, ds_percent = 100, updated_at = ? WHERE week = ?",
      new Date().toISOString(),
      week,
    );
  });

  emitSalaryEvent({ type: "votes-reset", week, count });
  return count;
}

/** Quinta (AAAA-MM-DD) da semana atual, usada quando o bot não manda a semana. */
function currentWeekKey(): string {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: process.env.SALARY_TIMEZONE?.trim() || "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const start = new Date(`${today}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 3) % 7));
  return start.toISOString().slice(0, 10);
}

/** Snapshot usado pelo bot (leitura) e por testes. */
export function salaryRealtimeSnapshot(weekInput?: string | null) {
  const poll = getSalaryPollState();
  const week = weekInput?.trim() || poll.week || currentWeekKey();
  const votes = salaryPollVotes(week);
  const sum = { yellow: 0, purple: 0, ds: 0 };
  for (const vote of votes) {
    sum.yellow += vote.yellowPercent;
    sum.purple += vote.purplePercent;
    sum.ds += vote.dsPercent;
  }
  const count = votes.length;
  return {
    week,
    status: poll.status,
    pollClosesAt: poll.pollClosesAt,
    votes,
    averages: count
      ? { yellow: sum.yellow / count, purple: sum.purple / count, ds: sum.ds / count }
      : { yellow: 0, purple: 0, ds: 0 },
    rules: { percentOptions: SALARY_PERCENT_OPTIONS, timezone: process.env.SALARY_TIMEZONE?.trim() || "America/Sao_Paulo" },
  };
}

/** Token compartilhado entre o bot e o painel (SALARY_TOKEN ou SYNC_TOKEN). */
export function salaryBridgeToken(): string {
  return (process.env.SALARY_TOKEN || process.env.SYNC_TOKEN || "").trim();
}

export function isSalaryBridgeAuthorized(request: Request): boolean {
  const token = salaryBridgeToken();
  if (!token) return false;
  const header = request.headers.get("authorization");
  if (header === `Bearer ${token}`) return true;
  const url = new URL(request.url);
  return url.searchParams.get("token") === token;
}
