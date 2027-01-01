import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { hashPassword } from "./password";
import { FORUM_SERVERS, serverLabel } from "./mir4/servers";
import { APP_TIMEZONE } from "./time";

type Param = string | number | null;

const globalForDb = globalThis as unknown as { __mir4db?: DatabaseSync };

function dbPath(): string {
  return process.env.DATABASE_PATH || path.join(process.cwd(), "data", "mir4.db");
}

export function getDb(): DatabaseSync {
  if (globalForDb.__mir4db) return globalForDb.__mir4db;

  const file = dbPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });

  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  migrate(db);
  seed(db);

  globalForDb.__mir4db = db;
  return db;
}

function migrate(db: DatabaseSync) {
  // Bancos da versão anterior (subsistema "arke") são renomeados preservando os dados.
  const legacyTables = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'arke_users'")
    .get();
  if (legacyTables) {
    db.exec(`
      ALTER TABLE arke_users RENAME TO weeklies_users;
      ALTER TABLE arke_sessions RENAME TO weeklies_sessions;
      ALTER TABLE arke_tabs RENAME TO weeklies_tabs;
      ALTER TABLE arke_checks RENAME TO weeklies_checks;
      DROP INDEX IF EXISTS idx_arke_tabs_user;
    `);
  }

  // O baú do castelo virou mensal: a chave do período passou a ser o primeiro
  // dia do mês e a coluna acompanhou o nome. Roda antes do schema porque o
  // índice novo aponta para month_start.
  if (hasColumn(db, "castle_prize_awards", "week_start") && !hasColumn(db, "castle_prize_awards", "month_start")) {
    db.exec("ALTER TABLE castle_prize_awards RENAME COLUMN week_start TO month_start");
  }

  // A funcionalidade de territórios (e o registro de Sabuk Clash que vivia na
  // mesma tela) foi removida: as tabelas saem junto do app que as lia.
  db.exec(
    "DROP TABLE IF EXISTS territory_history; DROP TABLE IF EXISTS server_territories; DROP TABLE IF EXISTS sabuk_wins;",
  );

  db.exec(`
    CREATE TABLE IF NOT EXISTS servers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      group_name TEXT NOT NULL,
      worldgroup_id INTEGER NOT NULL,
      world_id INTEGER NOT NULL,
      sync_enabled INTEGER NOT NULL DEFAULT 0,
      last_sync_at TEXT,
      last_sync_status TEXT,
      last_sync_message TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('ADMIN', 'USER')),
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_servers (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      PRIMARY KEY (user_id, server_id)
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS characters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      clan TEXT,
      class_name TEXT,
      level INTEGER,
      power_score INTEGER NOT NULL DEFAULT 0,
      peak_power INTEGER NOT NULL DEFAULT 0,
      peak_power_at TEXT,
      rank_position INTEGER,
      notes TEXT,
      sync_locked INTEGER NOT NULL DEFAULT 0,
      last_seen_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (server_id, name)
    );

    CREATE INDEX IF NOT EXISTS idx_characters_server_power ON characters (server_id, power_score DESC);
    CREATE INDEX IF NOT EXISTS idx_characters_name ON characters (name);

    CREATE TABLE IF NOT EXISTS power_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      power_score INTEGER NOT NULL,
      rank_position INTEGER,
      source TEXT NOT NULL,
      captured_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_power_history_character ON power_history (character_id, captured_at DESC);

    CREATE TABLE IF NOT EXISTS war_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      server_id INTEGER NOT NULL REFERENCES servers(id),
      war_type TEXT NOT NULL DEFAULT 'server_war',
      opponent TEXT,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      notes TEXT,
      source TEXT NOT NULL DEFAULT 'manual',
      created_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_war_sessions_character ON war_sessions (character_id, started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_war_sessions_server ON war_sessions (server_id, started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_war_sessions_open ON war_sessions (ended_at);

    CREATE TABLE IF NOT EXISTS sync_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      server_id INTEGER REFERENCES servers(id) ON DELETE SET NULL,
      status TEXT NOT NULL,
      source TEXT NOT NULL,
      rows_fetched INTEGER NOT NULL DEFAULT 0,
      rows_created INTEGER NOT NULL DEFAULT 0,
      rows_updated INTEGER NOT NULL DEFAULT 0,
      message TEXT,
      started_at TEXT NOT NULL,
      finished_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sync_runs_started ON sync_runs (started_at DESC);

    CREATE TABLE IF NOT EXISTS clans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      name_key TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clan_aliases (
      alias_key TEXT PRIMARY KEY,
      clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS clan_relations (
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
      stance TEXT NOT NULL CHECK (stance IN ('ally', 'neutral', 'enemy')),
      notes TEXT,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (server_id, clan_id)
    );

    CREATE TABLE IF NOT EXISTS character_clan_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      previous_clan_name TEXT,
      previous_clan_id INTEGER REFERENCES clans(id) ON DELETE SET NULL,
      clan_name TEXT NOT NULL,
      clan_id INTEGER REFERENCES clans(id) ON DELETE SET NULL,
      source TEXT NOT NULL,
      changed_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_clan_history_character ON character_clan_history (character_id, changed_at DESC);
    CREATE INDEX IF NOT EXISTS idx_clan_history_changed ON character_clan_history (changed_at DESC);

    CREATE TABLE IF NOT EXISTS teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      color TEXT,
      created_at TEXT NOT NULL,
      UNIQUE (server_id, name)
    );

    CREATE TABLE IF NOT EXISTS clan_teams (
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
      team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (server_id, clan_id)
    );

    CREATE INDEX IF NOT EXISTS idx_clan_teams_team ON clan_teams (team_id);

    -- Tickets amarelos de cada membro do time: preenchidos à mão. A data da
    -- última alteração alimenta o aviso de um mês sem revisão.
    CREATE TABLE IF NOT EXISTS team_tickets (
      character_id INTEGER PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      yellow_tickets INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    -- Membros do time que jogam em outro servidor: adicionados à mão no perfil
    -- do jogador e exibidos no time do servidor escolhido.
    CREATE TABLE IF NOT EXISTS team_external_members (
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      added_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      added_at TEXT NOT NULL,
      PRIMARY KEY (server_id, character_id)
    );

    CREATE TABLE IF NOT EXISTS salary_periods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      label TEXT,
      starts_on TEXT NOT NULL,
      ends_on TEXT NOT NULL,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      UNIQUE (server_id, starts_on)
    );

    CREATE INDEX IF NOT EXISTS idx_salary_periods_server ON salary_periods (server_id, starts_on DESC);

    CREATE TABLE IF NOT EXISTS salary_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      period_id INTEGER NOT NULL REFERENCES salary_periods(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('production', 'fixed')),
      slot INTEGER,
      name TEXT NOT NULL,
      amount INTEGER NOT NULL DEFAULT 0,
      note TEXT,
      castle_entry_id INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_salary_entries_period ON salary_entries (period_id, kind);

    CREATE TABLE IF NOT EXISTS salary_members (
      period_id INTEGER NOT NULL REFERENCES salary_periods(id) ON DELETE CASCADE,
      character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      tier TEXT NOT NULL DEFAULT 'A',
      share_percent INTEGER NOT NULL DEFAULT 100,
      attended_heist INTEGER NOT NULL DEFAULT 0,
      attended_altar INTEGER NOT NULL DEFAULT 0,
      attended_vale INTEGER NOT NULL DEFAULT 0,
      preference TEXT NOT NULL DEFAULT 'darksteel',
      stone_split TEXT NOT NULL DEFAULT 'half',
      yellow_percent INTEGER NOT NULL DEFAULT 0,
      purple_percent INTEGER NOT NULL DEFAULT 0,
      note TEXT,
      paid_at TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (period_id, character_id)
    );

    CREATE INDEX IF NOT EXISTS idx_salary_members_character ON salary_members (character_id);

    CREATE TABLE IF NOT EXISTS salary_poll_state (
      server_id INTEGER PRIMARY KEY REFERENCES servers(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'closed',
      week TEXT,
      poll_closes_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS salary_poll_votes (
      server_id INTEGER NOT NULL DEFAULT 0,
      week TEXT NOT NULL,
      discord_user_id TEXT NOT NULL,
      user_name TEXT,
      ranked_name TEXT,
      yellow_percent INTEGER NOT NULL DEFAULT 0,
      purple_percent INTEGER NOT NULL DEFAULT 0,
      ds_percent INTEGER NOT NULL DEFAULT 100,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (server_id, week, discord_user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_salary_poll_votes_week ON salary_poll_votes (week);

    -- Token único da API de leitura do ranking (GET /api/ranking), gerado em /sync.
    CREATE TABLE IF NOT EXISTS ranking_api_tokens (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      token TEXT NOT NULL UNIQUE,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      last_seen_at TEXT
    );

    -- Token de cada cópia do bot (um por servidor); identifica o servidor no painel.
    CREATE TABLE IF NOT EXISTS salary_bot_tokens (
      server_id INTEGER PRIMARY KEY REFERENCES servers(id) ON DELETE CASCADE,
      token TEXT NOT NULL UNIQUE,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      last_seen_at TEXT
    );

    CREATE TABLE IF NOT EXISTS salary_tiers (
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      tier TEXT NOT NULL,
      weight REAL NOT NULL,
      min_power INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (server_id, tier)
    );

    CREATE TABLE IF NOT EXISTS ce_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
      week_start TEXT NOT NULL,
      runs TEXT NOT NULL DEFAULT '{}',
      participants INTEGER NOT NULL DEFAULT 0,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (server_id, week_start, clan_id)
    );

    CREATE INDEX IF NOT EXISTS idx_ce_plans_server ON ce_plans (server_id, week_start DESC);

    CREATE TABLE IF NOT EXISTS ce_donations (
      plan_id INTEGER NOT NULL REFERENCES ce_plans(id) ON DELETE CASCADE,
      character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      gold_done INTEGER NOT NULL DEFAULT 0,
      gold_amount INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (plan_id, character_id)
    );

    -- Convidados da CE: gente de outro clã aliado que roda no clã do plano
    -- naquela semana (troca de horário ou clã alternativo).
    CREATE TABLE IF NOT EXISTS ce_plan_guests (
      plan_id INTEGER NOT NULL REFERENCES ce_plans(id) ON DELETE CASCADE,
      character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      added_at TEXT NOT NULL,
      PRIMARY KEY (plan_id, character_id)
    );

    -- O baú do castelo é mensal: month_start guarda o primeiro dia do mês.
    CREATE TABLE IF NOT EXISTS castle_prize_awards (
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      month_start TEXT NOT NULL,
      character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      prize TEXT NOT NULL CHECK (prize IN ('legendary', 'epic', 'rare', 'uncommon', 'common')),
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (server_id, month_start, character_id, prize)
    );

    CREATE INDEX IF NOT EXISTS idx_castle_prizes_server
      ON castle_prize_awards (server_id, month_start);

    -- Entrega do baú: um membro do mês recebe todos os baús dele de uma vez.
    CREATE TABLE IF NOT EXISTS castle_prize_deliveries (
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      month_start TEXT NOT NULL,
      character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      delivered_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      delivered_at TEXT NOT NULL,
      PRIMARY KEY (server_id, month_start, character_id)
    );

    -- Livro-caixa da distribuição de darksteel e gold do castelo: cada linha é
    -- um lançamento do dono do servidor (não guarda nomes de membros).
    CREATE TABLE IF NOT EXISTS castle_resource_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      month_start TEXT NOT NULL,
      label TEXT,
      darksteel INTEGER NOT NULL DEFAULT 0,
      gold INTEGER NOT NULL DEFAULT 0,
      kind TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_castle_resources_server
      ON castle_resource_entries (server_id, month_start);

    CREATE TABLE IF NOT EXISTS world_boss_fights (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      fought_on TEXT NOT NULL,
      fought_at TEXT NOT NULL,
      label TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      UNIQUE (server_id, fought_on, fought_at)
    );

    CREATE INDEX IF NOT EXISTS idx_world_boss_fights_server
      ON world_boss_fights (server_id, fought_on);

    CREATE TABLE IF NOT EXISTS world_boss_attendance (
      fight_id INTEGER NOT NULL REFERENCES world_boss_fights(id) ON DELETE CASCADE,
      character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (fight_id, character_id)
    );

    CREATE INDEX IF NOT EXISTS idx_world_boss_attendance_character
      ON world_boss_attendance (character_id);

    -- Bloco custom da presença: membros que lutam em outros servidores. O nome
    -- vem do ranking geral do jogo (personagem de outro servidor), não é
    -- digitado à mão.
    CREATE TABLE IF NOT EXISTS world_boss_custom_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      character_id INTEGER REFERENCES characters(id) ON DELETE CASCADE,
      name TEXT NOT NULL COLLATE NOCASE,
      created_at TEXT NOT NULL,
      UNIQUE (server_id, name)
    );

    CREATE INDEX IF NOT EXISTS idx_world_boss_custom_members_server
      ON world_boss_custom_members (server_id);

    CREATE TABLE IF NOT EXISTS world_boss_custom_attendance (
      fight_id INTEGER NOT NULL REFERENCES world_boss_fights(id) ON DELETE CASCADE,
      custom_member_id INTEGER NOT NULL REFERENCES world_boss_custom_members(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (fight_id, custom_member_id)
    );

    CREATE INDEX IF NOT EXISTS idx_world_boss_custom_attendance_member
      ON world_boss_custom_attendance (custom_member_id);

    -- Escalação da distribuição do World Boss: até 3 nomes por mapa (labyrinth,
    -- vale ou canal do Mirage) e por horário. O total de baús do mapa é
    -- dividido entre os nomes escalados na hora de exibir.
    CREATE TABLE IF NOT EXISTS world_boss_distribution (
      server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      slot_key TEXT NOT NULL,
      position INTEGER NOT NULL,
      member_name TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (server_id, slot_key, position)
    );

    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_key TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      home_server_id INTEGER REFERENCES servers(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS server_moves (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      from_server_id INTEGER REFERENCES servers(id) ON DELETE SET NULL,
      to_server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
      detected_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected')),
      source TEXT NOT NULL DEFAULT 'sync',
      confirmed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      decided_at TEXT,
      note TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_server_moves_status ON server_moves (status, detected_at DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_server_moves_pending ON server_moves (player_id, to_server_id)
      WHERE status = 'pending';

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor TEXT,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT,
      server_id INTEGER REFERENCES servers(id) ON DELETE SET NULL,
      detail TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log (created_at DESC);

    -- Subsistema de checklist (nome configurável em WEEKLIES_APP_NAME): contas,
    -- sessões, abas e marcações próprios, separados do painel.
    CREATE TABLE IF NOT EXISTS weeklies_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'MEMBER' CHECK (role IN ('ADMIN', 'MEMBER')),
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS weeklies_sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES weeklies_users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS weeklies_checks (
      tab_id INTEGER NOT NULL REFERENCES weeklies_tabs(id) ON DELETE CASCADE,
      item_key TEXT NOT NULL,
      period_key TEXT NOT NULL,
      checked_at TEXT NOT NULL,
      PRIMARY KEY (tab_id, item_key, period_key)
    );
  `);

  // Cada usuário pode ter várias abas nomeadas (uma por conta do jogo), cada
  // uma com o próprio checklist. O nome do sistema vem de WEEKLIES_APP_NAME.
  db.exec(`
    CREATE TABLE IF NOT EXISTS weeklies_tabs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES weeklies_users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, name COLLATE NOCASE)
    );

    CREATE INDEX IF NOT EXISTS idx_weeklies_tabs_user ON weeklies_tabs (user_id);
  `);

  // Garante pelo menos uma aba para cada conta existente (nome = nome de exibição).
  db.prepare(
    `INSERT INTO weeklies_tabs (user_id, name, created_at)
     SELECT u.id, COALESCE(NULLIF(TRIM(u.display_name), ''), u.username), ?
     FROM weeklies_users u
     WHERE NOT EXISTS (SELECT 1 FROM weeklies_tabs t WHERE t.user_id = u.id)`,
  ).run(new Date().toISOString());

  // Primeira versão guardava as marcações por usuário; agora são por aba.
  if (hasColumn(db, "weeklies_checks", "user_id")) {
    db.exec("PRAGMA foreign_keys = OFF");
    db.exec(`
      CREATE TABLE weeklies_checks_new (
        tab_id INTEGER NOT NULL REFERENCES weeklies_tabs(id) ON DELETE CASCADE,
        item_key TEXT NOT NULL,
        period_key TEXT NOT NULL,
        checked_at TEXT NOT NULL,
        PRIMARY KEY (tab_id, item_key, period_key)
      );

      INSERT INTO weeklies_checks_new (tab_id, item_key, period_key, checked_at)
        SELECT (SELECT t.id FROM weeklies_tabs t WHERE t.user_id = c.user_id ORDER BY t.id LIMIT 1),
               c.item_key, c.period_key, c.checked_at
        FROM weeklies_checks c
        WHERE EXISTS (SELECT 1 FROM weeklies_tabs t WHERE t.user_id = c.user_id);

      DROP TABLE weeklies_checks;
      ALTER TABLE weeklies_checks_new RENAME TO weeklies_checks;
    `);
    db.exec("PRAGMA foreign_keys = ON");
  } else if (!hasColumn(db, "weeklies_checks", "tab_id")) {
    db.exec("DROP TABLE weeklies_checks");
    db.exec(`
      CREATE TABLE weeklies_checks (
        tab_id INTEGER NOT NULL REFERENCES weeklies_tabs(id) ON DELETE CASCADE,
        item_key TEXT NOT NULL,
        period_key TEXT NOT NULL,
        checked_at TEXT NOT NULL,
        PRIMARY KEY (tab_id, item_key, period_key)
      )
    `);
  }

  // Enquete de salário passou a ser por servidor (uma cópia do bot por servidor).
  if (hasColumn(db, "salary_poll_state", "id")) {
    db.exec("DROP TABLE salary_poll_state");
    db.exec(`
      CREATE TABLE salary_poll_state (
        server_id INTEGER PRIMARY KEY REFERENCES servers(id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'closed',
        week TEXT,
        poll_closes_at TEXT,
        updated_at TEXT NOT NULL
      )
    `);
  }
  if (!hasColumn(db, "salary_poll_votes", "server_id")) {
    db.exec("PRAGMA foreign_keys = OFF");
    db.exec(`
      CREATE TABLE salary_poll_votes_new (
        server_id INTEGER NOT NULL DEFAULT 0,
        week TEXT NOT NULL,
        discord_user_id TEXT NOT NULL,
        user_name TEXT,
        ranked_name TEXT,
        yellow_percent INTEGER NOT NULL DEFAULT 0,
        purple_percent INTEGER NOT NULL DEFAULT 0,
        ds_percent INTEGER NOT NULL DEFAULT 100,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (server_id, week, discord_user_id)
      );

      DROP TABLE salary_poll_votes;
      ALTER TABLE salary_poll_votes_new RENAME TO salary_poll_votes;
      CREATE INDEX IF NOT EXISTS idx_salary_poll_votes_week ON salary_poll_votes (week);
    `);
    db.exec("PRAGMA foreign_keys = ON");
  }

  // A primeira versão do plano de CE era única por servidor; vira a semana atual.
  if (!hasColumn(db, "ce_plans", "week_start")) {
    const legacy = db
      .prepare("SELECT server_id, main_runs, ally_runs, participants, updated_by, updated_at FROM ce_plans")
      .all() as unknown as {
      server_id: number;
      main_runs: string;
      ally_runs: string;
      participants: number;
      updated_by: number | null;
      updated_at: string;
    }[];

    db.exec("PRAGMA foreign_keys = OFF");
    db.exec("DROP TABLE ce_plans");
    db.exec(`
      CREATE TABLE ce_plans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
        week_start TEXT NOT NULL,
        main_runs TEXT NOT NULL DEFAULT '{}',
        ally_runs TEXT NOT NULL DEFAULT '{}',
        participants INTEGER NOT NULL DEFAULT 0,
        updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (server_id, week_start)
      )
    `);
    const week = currentWeekStart();
    const insert = db.prepare(
      `INSERT INTO ce_plans (server_id, week_start, main_runs, ally_runs, participants, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const row of legacy) {
      insert.run(
        row.server_id,
        week,
        row.main_runs,
        row.ally_runs,
        row.participants,
        row.updated_by,
        row.updated_at,
      );
    }
    db.exec("PRAGMA foreign_keys = ON");
    db.exec("CREATE INDEX IF NOT EXISTS idx_ce_plans_server ON ce_plans (server_id, week_start DESC)");
  }

  // Agora cada clã aliado tem o próprio plano na semana. O plano antigo
  // guardava principal + aliado juntos; vira um plano para cada um dos dois
  // primeiros clãs aliados, preservando runs e doações.
  if (!hasColumn(db, "ce_plans", "clan_id")) {
    const legacyPlans = db
      .prepare(
        `SELECT id, server_id, week_start, main_runs, ally_runs, participants, updated_by, updated_at
         FROM ce_plans`,
      )
      .all() as unknown as {
      id: number;
      server_id: number;
      week_start: string;
      main_runs: string;
      ally_runs: string;
      participants: number;
      updated_by: number | null;
      updated_at: string;
    }[];
    const legacyDonations = db
      .prepare("SELECT plan_id, character_id, gold_done, updated_at FROM ce_donations")
      .all() as unknown as {
      plan_id: number;
      character_id: number;
      gold_done: number;
      updated_at: string;
    }[];
    const alliedClans = db.prepare(
      `SELECT cl.id, COUNT(c.id) AS members
       FROM clan_relations r
       JOIN clans cl ON cl.id = r.clan_id
       LEFT JOIN characters c ON c.clan_id = cl.id AND c.server_id = r.server_id
       WHERE r.server_id = ? AND r.stance = 'ally'
       GROUP BY cl.id
       ORDER BY members DESC, cl.name COLLATE NOCASE ASC`,
    );
    const characterClan = db.prepare("SELECT clan_id FROM characters WHERE id = ?");

    db.exec("PRAGMA foreign_keys = OFF");
    db.exec("DROP TABLE ce_donations");
    db.exec("DROP TABLE ce_plans");
    db.exec(`
      CREATE TABLE ce_plans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
        clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
        week_start TEXT NOT NULL,
        runs TEXT NOT NULL DEFAULT '{}',
        participants INTEGER NOT NULL DEFAULT 0,
        updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (server_id, week_start, clan_id)
      );

      CREATE INDEX IF NOT EXISTS idx_ce_plans_server ON ce_plans (server_id, week_start DESC);

      CREATE TABLE ce_donations (
        plan_id INTEGER NOT NULL REFERENCES ce_plans(id) ON DELETE CASCADE,
        character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        gold_done INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (plan_id, character_id)
      );
    `);

    const insertPlan = db.prepare(
      `INSERT INTO ce_plans (server_id, clan_id, week_start, runs, participants, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    const insertDonation = db.prepare(
      `INSERT OR IGNORE INTO ce_donations (plan_id, character_id, gold_done, updated_at)
       VALUES (?, ?, ?, ?)`,
    );
    const migrated = new Map<
      number,
      { mainPlanId: number; allyPlanId: number | null; allyClanId: number | null }
    >();

    for (const plan of legacyPlans) {
      const clans = alliedClans.all(plan.server_id) as unknown as { id: number; members: number }[];
      const [mainClan, allyClan] = clans;
      if (!mainClan) continue;

      const mainPlanId = Number(
        insertPlan.run(
          plan.server_id,
          mainClan.id,
          plan.week_start,
          plan.main_runs,
          mainClan.members,
          plan.updated_by,
          plan.updated_at,
        ).lastInsertRowid,
      );
      const allyPlanId = allyClan
        ? Number(
            insertPlan.run(
              plan.server_id,
              allyClan.id,
              plan.week_start,
              plan.ally_runs,
              allyClan.members,
              plan.updated_by,
              plan.updated_at,
            ).lastInsertRowid,
          )
        : null;

      migrated.set(plan.id, { mainPlanId, allyPlanId, allyClanId: allyClan?.id ?? null });
    }

    for (const donation of legacyDonations) {
      const target = migrated.get(donation.plan_id);
      if (!target) continue;
      const character = characterClan.get(donation.character_id) as
        | { clan_id: number | null }
        | undefined;
      const planId =
        target.allyPlanId !== null && character?.clan_id === target.allyClanId
          ? target.allyPlanId
          : target.mainPlanId;
      insertDonation.run(planId, donation.character_id, donation.gold_done, donation.updated_at);
    }

    db.exec("PRAGMA foreign_keys = ON");
  }

  // Um membro passou a poder receber vários baús, um de cada raridade: a
  // chave primária antiga (que limitava a um prêmio por membro) vira
  // (servidor, mês, membro, prêmio).
  const castleAwardsSql = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'castle_prize_awards'")
    .get() as unknown as { sql: string | null } | undefined;
  if (castleAwardsSql?.sql && !/PRIMARY KEY \(server_id, month_start, character_id, prize\)/.test(castleAwardsSql.sql)) {
    db.exec("PRAGMA foreign_keys = OFF");
    db.exec(`
      CREATE TABLE castle_prize_awards_new (
        server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
        month_start TEXT NOT NULL,
        character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        prize TEXT NOT NULL CHECK (prize IN ('legendary', 'epic', 'rare', 'uncommon', 'common')),
        updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (server_id, month_start, character_id, prize)
      );

      INSERT INTO castle_prize_awards_new (server_id, month_start, character_id, prize, updated_by, updated_at)
        SELECT server_id, month_start, character_id, prize, updated_by, updated_at
        FROM castle_prize_awards;

      DROP TABLE castle_prize_awards;
      ALTER TABLE castle_prize_awards_new RENAME TO castle_prize_awards;

      CREATE INDEX IF NOT EXISTS idx_castle_prizes_server
        ON castle_prize_awards (server_id, month_start);
    `);
    db.exec("PRAGMA foreign_keys = ON");
  }

  // A distribuição do World Boss passou a ser por servidor. A tabela antiga
  // não tinha servidor: as escalações existentes ficam no primeiro servidor.
  const distributionSql = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'world_boss_distribution'")
    .get() as unknown as { sql: string | null } | undefined;
  if (distributionSql?.sql && !/server_id/.test(distributionSql.sql)) {
    db.exec("PRAGMA foreign_keys = OFF");
    db.exec(`
      CREATE TABLE world_boss_distribution_new (
        server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
        slot_key TEXT NOT NULL,
        position INTEGER NOT NULL,
        member_name TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (server_id, slot_key, position)
      );

      INSERT INTO world_boss_distribution_new (server_id, slot_key, position, member_name, updated_at)
        SELECT (SELECT id FROM servers
                ORDER BY CASE WHEN group_name = 'EU1' THEN 0 ELSE 1 END, group_name, code
                LIMIT 1),
               slot_key, position, member_name, updated_at
        FROM world_boss_distribution
        WHERE EXISTS (SELECT 1 FROM servers);

      DROP TABLE world_boss_distribution;
      ALTER TABLE world_boss_distribution_new RENAME TO world_boss_distribution;
    `);
    db.exec("PRAGMA foreign_keys = ON");
  }

  // Colunas adicionadas depois da primeira versão do schema.
  ensureColumn(db, "world_boss_custom_members", "character_id", "INTEGER REFERENCES characters(id) ON DELETE CASCADE");
  ensureColumn(db, "characters", "clan_id", "INTEGER REFERENCES clans(id)");
  ensureColumn(db, "characters", "player_id", "INTEGER REFERENCES players(id)");
  ensureColumn(db, "characters", "team_id", "INTEGER REFERENCES teams(id) ON DELETE SET NULL");
  // Quando o personagem some do ranking do fórum, sai do servidor (ou do jogo).
  ensureColumn(db, "characters", "gone_at", "TEXT");
  ensureColumn(db, "user_servers", "role", "TEXT NOT NULL DEFAULT 'editor'");
  ensureColumn(db, "salary_entries", "slot", "INTEGER");
  // Custo pago pelo vale (desconta) ou pelo castelo (pago por hora, não desconta).
  ensureColumn(db, "salary_entries", "source", "TEXT NOT NULL DEFAULT 'vale'");
  // Ouro personalizado por membro da CE: o valor doado de fato na semana.
  ensureColumn(db, "ce_donations", "gold_amount", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "salary_members", "preference", "TEXT NOT NULL DEFAULT 'darksteel'");
  ensureColumn(db, "salary_members", "stone_split", "TEXT NOT NULL DEFAULT 'half'");
  // Voto do salário em percentual de pedra (0/25/50/75/100), como no bot.
  ensureColumn(db, "salary_members", "yellow_percent", "INTEGER NOT NULL DEFAULT 0");
  const percentAdded = ensureColumn(db, "salary_members", "purple_percent", "INTEGER NOT NULL DEFAULT 0");
  if (percentAdded && hasColumn(db, "salary_members", "preference")) {
    db.exec(`
      UPDATE salary_members SET yellow_percent = 50, purple_percent = 50
       WHERE preference = 'stone' AND stone_split = 'half';
      UPDATE salary_members SET yellow_percent = 100, purple_percent = 0
       WHERE preference = 'stone' AND stone_split = 'yellow';
      UPDATE salary_members SET yellow_percent = 0, purple_percent = 100
       WHERE preference = 'stone' AND stone_split = 'purple';
    `);
  }
  ensureColumn(db, "salary_members", "attended_heist", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "salary_members", "attended_altar", "INTEGER NOT NULL DEFAULT 0");
  const valeAdded = ensureColumn(db, "salary_members", "attended_vale", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "salary_members", "paid_at", "TEXT");
  // Custo do castelo espelha um lançamento em castle_resource_entries; o vínculo
  // permite remover o espelho junto quando o custo da semana for apagado.
  ensureColumn(db, "salary_entries", "castle_entry_id", "INTEGER");
  // Lançamento gerado sozinho pelos baús do castelo (o dono não o cria à mão).
  ensureColumn(db, "castle_resource_entries", "kind", "TEXT");
  const powerAdded = ensureColumn(db, "salary_tiers", "min_power", "INTEGER NOT NULL DEFAULT 0");

  // Presença única antiga vira presença no vale; faixas criadas antes ganham o poder mínimo padrão.
  if (valeAdded && hasColumn(db, "salary_members", "attended")) {
    db.exec("UPDATE salary_members SET attended_vale = attended");
  }
  if (powerAdded) {
    db.exec("UPDATE salary_tiers SET min_power = 500000 WHERE tier = 'A'");
    db.exec("UPDATE salary_tiers SET min_power = 450000 WHERE tier = 'B'");
    db.exec("UPDATE salary_tiers SET min_power = 390000 WHERE tier = 'C'");
    db.exec("UPDATE salary_tiers SET min_power = 350000 WHERE tier = 'D'");
    db.exec("UPDATE salary_tiers SET min_power = 0 WHERE tier = 'E'");
  }

  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_world_boss_custom_members_character ON world_boss_custom_members (server_id, character_id) WHERE character_id IS NOT NULL",
  );
  db.exec("CREATE INDEX IF NOT EXISTS idx_characters_clan ON characters (server_id, clan_id)");
  db.exec("CREATE INDEX IF NOT EXISTS idx_characters_player ON characters (player_id)");
  db.exec("CREATE INDEX IF NOT EXISTS idx_clan_relations_server ON clan_relations (server_id, stance)");
  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_salary_entries_slot ON salary_entries (period_id, slot) WHERE slot IS NOT NULL",
  );
  backfillSalarySlots(db);

  // Transferência não passa mais por aprovação: pendências antigas são aplicadas agora.
  confirmLegacyPendingMoves(db);
}

function confirmLegacyPendingMoves(db: DatabaseSync): void {
  const pending = db
    .prepare("SELECT id, player_id, to_server_id, detected_at FROM server_moves WHERE status = 'pending' ORDER BY detected_at ASC")
    .all() as unknown as { id: number; player_id: number; to_server_id: number; detected_at: string }[];
  if (pending.length === 0) return;

  const now = new Date().toISOString();
  const confirm = db.prepare("UPDATE server_moves SET status = 'confirmed', decided_at = ? WHERE id = ?");
  const moveHome = db.prepare("UPDATE players SET home_server_id = ?, updated_at = ? WHERE id = ?");
  for (const move of pending) {
    confirm.run(move.detected_at, move.id);
    moveHome.run(move.to_server_id, now, move.player_id);
  }
}

/** Lançamentos de produção antigos (antes dos três vales) recebem os espaços livres. */
function backfillSalarySlots(db: DatabaseSync): void {
  const rows = db
    .prepare(
      "SELECT id, period_id FROM salary_entries WHERE kind = 'production' AND slot IS NULL ORDER BY period_id, id",
    )
    .all() as unknown as { id: number; period_id: number }[];
  if (rows.length === 0) return;

  const update = db.prepare("UPDATE salary_entries SET slot = ? WHERE id = ?");
  const used = new Map<number, Set<number>>();
  for (const row of rows) {
    let taken = used.get(row.period_id);
    if (!taken) {
      const existing = db
        .prepare("SELECT slot FROM salary_entries WHERE period_id = ? AND slot IS NOT NULL")
        .all(row.period_id) as unknown as { slot: number }[];
      taken = new Set(existing.map((entry) => entry.slot));
      used.set(row.period_id, taken);
    }
    const slot = [1, 2, 3].find((candidate) => !taken.has(candidate));
    if (slot === undefined) continue;
    taken.add(slot);
    update.run(slot, row.id);
  }
}

/** Segunda-feira da semana atual, no fuso da app. */
function currentWeekStart(): string {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

function hasColumn(db: DatabaseSync, table: string, column: string): boolean {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as unknown as { name: string }[];
  return columns.some((entry) => entry.name === column);
}

/** Adiciona a coluna se faltar; retorna true quando ela acabou de ser criada. */
function ensureColumn(db: DatabaseSync, table: string, column: string, definition: string): boolean {
  if (hasColumn(db, table, column)) return false;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  return true;
}

function seed(db: DatabaseSync) {
  const now = new Date().toISOString();

  // Todos os servidores publicados nascem com a coleta ativa; o ON CONFLICT
  // preserva o que o admin desativou depois.
  const upsertServer = db.prepare(`
    INSERT INTO servers (code, label, group_name, worldgroup_id, world_id, sync_enabled, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?)
    ON CONFLICT(code) DO UPDATE SET
      label = excluded.label,
      group_name = excluded.group_name,
      worldgroup_id = excluded.worldgroup_id,
      world_id = excluded.world_id
  `);

  for (const server of FORUM_SERVERS) {
    upsertServer.run(
      server.code,
      serverLabel(server.code),
      server.groupName,
      server.worldgroupId,
      server.worldId,
      now,
    );
  }

  const userCount = db.prepare("SELECT COUNT(*) AS total FROM users").get() as { total: number };
  if (userCount.total === 0) {
    const password = process.env.ADMIN_PASSWORD || "admin123";
    db.prepare(
      `INSERT INTO users (username, display_name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, 'ADMIN', 1, ?)`,
    ).run("admin", "Administrador", hashPassword(password), now);
  }

  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);

  // Admin inicial do subsistema de checklist (independente do login do painel).
  const weekliesCount = db.prepare("SELECT COUNT(*) AS total FROM weeklies_users").get() as { total: number };
  if (weekliesCount.total === 0) {
    const password = process.env.WEEKLIES_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || "admin123";
    const result = db
      .prepare(
        `INSERT INTO weeklies_users (username, display_name, password_hash, role, active, created_at)
         VALUES (?, ?, ?, 'ADMIN', 1, ?)`,
      )
      .run("admin", "Administrador", hashPassword(password), now);
    db.prepare("INSERT INTO weeklies_tabs (user_id, name, created_at) VALUES (?, ?, ?)").run(
      Number(result.lastInsertRowid),
      "Administrador",
      now,
    );
  }
  db.prepare("DELETE FROM weeklies_sessions WHERE expires_at < ?").run(now);
}

export function queryAll<T>(sql: string, ...params: Param[]): T[] {
  const stmt = getDb().prepare(sql);
  return stmt.all(...params) as unknown as T[];
}

export function queryOne<T>(sql: string, ...params: Param[]): T | undefined {
  const stmt = getDb().prepare(sql);
  return stmt.get(...params) as unknown as T | undefined;
}

export function execute(sql: string, ...params: Param[]): { changes: number; lastInsertRowid: number } {
  const stmt = getDb().prepare(sql);
  const result = stmt.run(...params);
  return {
    changes: Number(result.changes),
    lastInsertRowid: Number(result.lastInsertRowid),
  };
}

export function transaction<T>(fn: () => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
