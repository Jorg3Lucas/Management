import { EventEmitter } from "node:events";
import { execute, queryAll, queryOne, transaction } from "./db";
import {
  findSalaryMembersByName,
  normalizeSalaryVote,
  salaryMemberVoteInfo,
  updateSalaryMemberVote,
  SALARY_PERCENT_OPTIONS,
} from "./salaries";
import { resolveSalaryBotToken } from "./salary-tokens";

/**
 * Ponte em tempo real do salário entre cada bot do Discord e o painel.
 *
 * Cada servidor tem a sua cópia do bot com um token próprio (`salary_bot_tokens`,
 * gerado em `/salaries`). O token identifica o servidor: o bot manda os eventos
 * `vote`, `poll` e `votes-reset` para `POST /api/salary/votes` e
 * `POST /api/salary/poll`, e o voto é gravado no elenco da semana daquele
 * servidor. O bot também escuta o SSE em `/api/salary/events` para receber
 * edições feitas no painel (`member-update`).
 */

export type SalaryScope = { serverId: number; serverCode: string };

export type SalaryRealtimeEvent =
  | {
      type: "vote";
      serverId: number;
      week: string;
      userId: string;
      userName: string;
      rankedName: string | null;
      yellowPercent: number;
      purplePercent: number;
      dsPercent: number;
      matched: number;
    }
  | { type: "poll"; serverId: number; status: string; week: string; pollClosesAt: string | null }
  | { type: "votes-reset"; serverId: number; week: string; count: number }
  | {
      type: "member-update";
      serverId: number;
      server: string | null;
      periodId: number;
      characterId: number;
      name?: string;
      yellowPercent?: number;
      purplePercent?: number;
      week?: string;
    };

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

/** Emite `member-update` com nome, voto e semana para o bot aplicar no Discord. */
export function emitMemberUpdate(periodId: number, characterId: number): void {
  const info = salaryMemberVoteInfo(periodId, characterId);
  const server = queryOne<{ server_id: number; code: string }>(
    `SELECT p.server_id, s.code
     FROM salary_periods p
     JOIN servers s ON s.id = p.server_id
     WHERE p.id = ?`,
    periodId,
  );
  if (!server) return;
  emitSalaryEvent({
    type: "member-update",
    serverId: server.server_id,
    server: server.code,
    periodId,
    characterId,
    ...(info ?? {}),
  });
}

export type SalaryPollState = {
  status: "open" | "closed";
  week: string | null;
  pollClosesAt: string | null;
  updatedAt: string;
};

/** Estado da enquete do servidor; sem linha ainda, devolve "closed". */
export function getSalaryPollState(serverId: number): SalaryPollState {
  const row = queryOne<{
    status: string;
    week: string | null;
    poll_closes_at: string | null;
    updated_at: string;
  }>(
    "SELECT status, week, poll_closes_at, updated_at FROM salary_poll_state WHERE server_id = ?",
    serverId,
  );
  return {
    status: row?.status === "open" ? "open" : "closed",
    week: row?.week ?? null,
    pollClosesAt: row?.poll_closes_at ?? null,
    updatedAt: row?.updated_at ?? new Date().toISOString(),
  };
}

function savePollState(
  serverId: number,
  state: { status: "open" | "closed"; week: string | null; pollClosesAt: string | null },
): void {
  execute(
    `INSERT INTO salary_poll_state (server_id, status, week, poll_closes_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(server_id) DO UPDATE SET
       status = excluded.status,
       week = excluded.week,
       poll_closes_at = excluded.poll_closes_at,
       updated_at = excluded.updated_at`,
    serverId,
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

export function salaryPollVotes(week: string, serverId: number): SalaryPollVote[] {
  return queryAll<{
    discord_user_id: string;
    user_name: string | null;
    ranked_name: string | null;
    yellow_percent: number;
    purple_percent: number;
    ds_percent: number;
    updated_at: string;
  }>(
    "SELECT * FROM salary_poll_votes WHERE week = ? AND server_id = ? ORDER BY updated_at DESC",
    week,
    serverId,
  ).map((row) => ({
    userId: row.discord_user_id,
    userName: row.user_name,
    rankedName: row.ranked_name,
    yellowPercent: row.yellow_percent,
    purplePercent: row.purple_percent,
    dsPercent: row.ds_percent,
    updatedAt: row.updated_at,
  }));
}

/** Aplica o voto recebido do bot no elenco da semana do servidor. */
function applyVoteToRoster(
  serverId: number,
  week: string,
  names: string[],
  yellowPercent: number,
  purplePercent: number,
): number {
  const periods = queryAll<{ id: number }>(
    "SELECT id FROM salary_periods WHERE starts_on = ? AND server_id = ?",
    week,
    serverId,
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
          emitMemberUpdate(period.id, member.character_id);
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
  discordName?: string | null;
  rankedName?: string | null;
  yellowPercent: unknown;
  purplePercent: unknown;
  week?: string | null;
};

export function applyBotVote(
  scope: SalaryScope,
  input: BotVoteInput,
): { ok: true; week: string; matched: number } | { ok: false; error: string } {
  const userId = String(input.userId ?? "").trim();
  if (!userId) return { ok: false, error: "userId is required." };

  const vote = normalizeSalaryVote(Number(input.yellowPercent), Number(input.purplePercent));
  if (!vote.ok) return vote;

  const week = String(input.week ?? "").trim() || getSalaryPollState(scope.serverId).week || currentWeekKey();
  const discordName = String(input.discordName ?? "").trim() || null;
  const userName = String(input.userName ?? input.displayName ?? discordName ?? "").trim() || null;
  const rankedName = String(input.rankedName ?? "").trim() || null;
  const now = new Date().toISOString();

  transaction(() => {
    execute(
      `INSERT INTO salary_poll_votes
         (server_id, week, discord_user_id, user_name, ranked_name, yellow_percent, purple_percent, ds_percent, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(server_id, week, discord_user_id) DO UPDATE SET
         user_name = excluded.user_name,
         ranked_name = excluded.ranked_name,
         yellow_percent = excluded.yellow_percent,
         purple_percent = excluded.purple_percent,
         ds_percent = excluded.ds_percent,
         updated_at = excluded.updated_at`,
      scope.serverId,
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
    scope.serverId,
    week,
    [rankedName ?? "", userName ?? "", discordName ?? ""],
    vote.yellowPercent,
    vote.purplePercent,
  );

  emitSalaryEvent({
    type: "vote",
    serverId: scope.serverId,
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

export function applyPollStatus(
  scope: SalaryScope,
  input: { status?: unknown; week?: unknown; pollClosesAt?: unknown },
): { status: "open" | "closed"; week: string; pollClosesAt: string | null } {
  const status = String(input.status ?? "").toLowerCase() === "open" ? "open" : "closed";
  const week = String(input.week ?? "").trim() || getSalaryPollState(scope.serverId).week || currentWeekKey();
  const pollClosesAt = input.pollClosesAt ? String(input.pollClosesAt) : null;
  savePollState(scope.serverId, { status, week, pollClosesAt });
  emitSalaryEvent({ type: "poll", serverId: scope.serverId, status, week, pollClosesAt });
  return { status, week, pollClosesAt };
}

/** Volta todos os votos da semana para 100% Darksteel (0% de pedra). */
export function resetSalaryVotes(scope: SalaryScope, weekInput?: unknown): number {
  const week = String(weekInput ?? "").trim() || getSalaryPollState(scope.serverId).week || currentWeekKey();
  const periods = queryAll<{ id: number }>(
    "SELECT id FROM salary_periods WHERE starts_on = ? AND server_id = ?",
    week,
    scope.serverId,
  );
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
      "UPDATE salary_poll_votes SET yellow_percent = 0, purple_percent = 0, ds_percent = 100, updated_at = ? WHERE week = ? AND server_id = ?",
      new Date().toISOString(),
      week,
      scope.serverId,
    );
  });

  emitSalaryEvent({ type: "votes-reset", serverId: scope.serverId, week, count });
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

/** Snapshot usado pela tela e pelo bot. */
export function salaryRealtimeSnapshot(scope: SalaryScope, weekInput?: string | null) {
  const poll = getSalaryPollState(scope.serverId);
  const week = weekInput?.trim() || poll.week || currentWeekKey();
  const votes = salaryPollVotes(week, scope.serverId);
  const sum = { yellow: 0, purple: 0, ds: 0 };
  for (const vote of votes) {
    sum.yellow += vote.yellowPercent;
    sum.purple += vote.purplePercent;
    sum.ds += vote.dsPercent;
  }
  const count = votes.length;
  return {
    server: scope.serverCode,
    serverId: scope.serverId,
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

/** Token da requisição: Authorization: Bearer <token> ou ?token=<token>. */
function requestToken(request: Request): string {
  const header = request.headers.get("authorization");
  if (header?.startsWith("Bearer ")) return header.slice(7).trim();
  return new URL(request.url).searchParams.get("token")?.trim() ?? "";
}

/**
 * Resolve o servidor dono do token do bot. Devolve null quando o token é
 * inválido/ausente (ou foi revogado em /salaries).
 */
export function resolveSalaryBridgeAuth(request: Request): SalaryScope | null {
  const resolved = resolveSalaryBotToken(requestToken(request));
  return resolved ? { serverId: resolved.serverId, serverCode: resolved.serverCode } : null;
}

export function isSalaryBridgeAuthorized(request: Request): boolean {
  return Boolean(resolveSalaryBridgeAuth(request));
}
