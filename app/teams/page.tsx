import Link from "next/link";
import { cookies } from "next/headers";
import type { Metadata } from "next";
import { accessibleServers, canEditServer, requireUser } from "@/lib/auth";
import { formatNumber, formatPower } from "@/lib/format";
import { formatDate } from "@/lib/time";
import { getT } from "@/lib/i18n";
import {
  TEAM_SERVER_COOKIE,
  allianceRoster,
  ensureAllianceTeam,
  externalTeamMembers,
  teamTicketsFresh,
  type AllianceMemberRow,
} from "@/lib/teams";
import { Flash, StatCard } from "@/components/ui";
import { AutoSave } from "@/components/AutoSave";
import { ConfirmButton } from "@/components/ConfirmButton";
import {
  saveTeamTicketsAction,
  selectTeamServerAction,
  unlinkExternalTeamMemberAction,
} from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("teams.metadata") };
}

export const dynamic = "force-dynamic";

type ClanGroup = {
  id: number;
  name: string;
  power: number;
  members: AllianceMemberRow[];
};

export default async function TeamsPage({
  searchParams,
}: {
  searchParams: Promise<{ server?: string; ok?: string; error?: string }>;
}) {
  const user = await requireUser();
  const { locale, t } = await getT();
  const params = await searchParams;

  const managed = accessibleServers(user).filter((server) => canEditServer(user, server.id));
  const requested = (params.server ?? "").toUpperCase();
  // Sem servidor na URL, volta no último escolhido no filtro (se ainda houver acesso).
  const remembered =
    requested === "" ? ((await cookies()).get(TEAM_SERVER_COOKIE)?.value ?? "").toUpperCase() : "";
  const selected =
    managed.find((server) => server.code === requested) ??
    managed.find((server) => server.code === remembered) ??
    managed[0] ??
    null;

  // O time é a aliança: mantém o time do servidor e os clãs aliados dentro dele
  // para que ficha do jogador e salários mostrem o mesmo time.
  if (selected) ensureAllianceTeam(selected.id);

  const roster = selected ? allianceRoster(selected.id) : [];
  const externalMembers = selected ? externalTeamMembers(selected.id) : [];

  // O time é a aliança do servidor: agrupa os aliados por clã para exibir todo mundo.
  const byClan = new Map<number, ClanGroup>();
  for (const row of roster) {
    let group = byClan.get(row.clan_id);
    if (!group) {
      group = { id: row.clan_id, name: row.clan_name, power: 0, members: [] };
      byClan.set(row.clan_id, group);
    }
    group.power += row.power_score;
    group.members.push(row);
  }
  const clans = [...byClan.values()].sort(
    (a, b) => b.power - a.power || a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
  const totalPower = roster.reduce((sum, row) => sum + row.power_score, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">{t("teams.eyebrow")}</p>
          <h1 className="page-title">{t("teams.title")}</h1>
          <p className="page-sub">{t("teams.sub")}</p>
        </div>
      </div>

      <Flash ok={params.ok} error={params.error} />

      {managed.length === 0 ? <div className="alert warn">{t("gest.noServers")}</div> : null}

      {managed.length > 0 ? (
        <form className="filters filter-bar" action={selectTeamServerAction}>
          <div className="field">
            <label htmlFor="server">{t("common.server")}</label>
            <select id="server" name="server" defaultValue={selected?.code ?? ""}>
              {managed.map((server) => (
                <option key={server.id} value={server.code}>
                  {server.label} — {server.group_name}
                </option>
              ))}
            </select>
          </div>
          <button className="btn" type="submit">
            {t("common.filter")}
          </button>
        </form>
      ) : null}

      {selected ? (
        <>
          <div className="stat-grid">
            <StatCard
              tone="gold"
              label={t("teams.statTeams")}
              value={clans.length}
              foot={t("teams.statTeamsFoot", { server: selected.label })}
            />
            <StatCard
              tone="cyan"
              label={t("teams.statPlayers")}
              value={formatNumber(roster.length, locale)}
              foot={t("teams.statPlayersFoot")}
            />
            <StatCard
              tone="violet"
              label={t("teams.statPower")}
              value={formatPower(totalPower, locale)}
              foot={t("teams.statPowerFoot")}
            />
          </div>

          {clans.length === 0 ? <div className="alert">{t("teams.noAllies", { server: selected.label })}</div> : null}

          {clans.length > 0 ? <p className="table-hint">{t("teams.ticketsHint")}</p> : null}

          {clans.map((clan) => (
            <section key={clan.id} className="card" style={{ marginBottom: 16 }}>
              <div className="card-head">
                <div>
                  <div className="card-title">{clan.name}</div>
                  <div className="card-sub">
                    {t("teams.clanSummary", {
                      members: formatNumber(clan.members.length, locale),
                      power: formatPower(clan.power, locale),
                    })}
                  </div>
                </div>
                <div className="row">
                  <span className="badge ok">{t("stance.ally")}</span>
                  <span className="badge">{t("teams.powerBadge", { power: formatPower(clan.power, locale) })}</span>
                </div>
              </div>
              <div className="card-body tight">
                <div className="table-wrap">
                  <table className="data">
                    <thead>
                      <tr>
                        <th>{t("teams.colPlayer")}</th>
                        <th>{t("teams.colClass")}</th>
                        <th className="num">{t("teams.colPower")}</th>
                        <th>{t("teams.colTickets")}</th>
                        <th>{t("teams.colStatus")}</th>
                        <th>{t("teams.colServer")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {clan.members.map((member) => {
                        const fresh = teamTicketsFresh(member.tickets_updated_at);
                        return (
                          <tr key={member.character_id}>
                            <td>
                              <Link className="player-name" href={`/players/${member.character_id}`}>
                                {member.character_name}
                              </Link>
                            </td>
                            <td className="small muted nowrap">{member.class_name ?? "—"}</td>
                            <td className="num mono">{formatPower(member.power_score, locale)}</td>
                            <td>
                              <form action={saveTeamTicketsAction} className="inline-form">
                                <AutoSave delay={600} />
                                <input type="hidden" name="characterId" value={member.character_id} />
                                <input type="hidden" name="serverId" value={selected.id} />
                                <input
                                  className="ticket-input"
                                  type="number"
                                  name="yellowTickets"
                                  min={0}
                                  max={999999}
                                  step={1}
                                  inputMode="numeric"
                                  defaultValue={member.yellow_tickets}
                                  placeholder="0"
                                  aria-label={t("teams.ticketsAria", { player: member.character_name })}
                                />
                              </form>
                            </td>
                            <td className="nowrap">
                              <span className={`badge ${fresh ? "ok" : "err"}`}>
                                {fresh ? t("teams.ticketsFresh") : t("teams.ticketsStale")}
                              </span>
                              <div className="player-clan">
                                {member.tickets_updated_at
                                  ? t("teams.ticketsUpdatedOn", {
                                      date: formatDate(member.tickets_updated_at, locale),
                                    })
                                  : t("teams.ticketsNever")}
                              </div>
                            </td>
                            <td className="nowrap">
                              <span className="badge">{member.current_server_label ?? "—"}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          ))}

          {externalMembers.length > 0 ? (
            <section className="card" style={{ marginBottom: 16 }}>
              <div className="card-head">
                <div>
                  <div className="card-title">{t("teams.externalTitle")}</div>
                  <div className="card-sub">{t("teams.externalSub", { server: selected.label })}</div>
                </div>
                <span className="badge purple">
                  {t("teams.externalCount", { count: externalMembers.length })}
                </span>
              </div>
              <div className="card-body tight">
                <div className="table-wrap">
                  <table className="data">
                    <thead>
                      <tr>
                        <th>{t("teams.colPlayer")}</th>
                        <th>{t("teams.colClass")}</th>
                        <th className="num">{t("teams.colPower")}</th>
                        <th>{t("teams.colTickets")}</th>
                        <th>{t("teams.colStatus")}</th>
                        <th>{t("teams.colServer")}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {externalMembers.map((member) => {
                        const fresh = teamTicketsFresh(member.tickets_updated_at);
                        return (
                          <tr key={member.character_id}>
                            <td>
                              <Link className="player-name" href={`/players/${member.character_id}`}>
                                {member.character_name}
                              </Link>
                            </td>
                            <td className="small muted nowrap">{member.class_name ?? "—"}</td>
                            <td className="num mono">{formatPower(member.power_score, locale)}</td>
                            <td>
                              <form action={saveTeamTicketsAction} className="inline-form">
                                <AutoSave delay={600} />
                                <input type="hidden" name="characterId" value={member.character_id} />
                                <input type="hidden" name="serverId" value={selected.id} />
                                <input
                                  className="ticket-input"
                                  type="number"
                                  name="yellowTickets"
                                  min={0}
                                  max={999999}
                                  step={1}
                                  inputMode="numeric"
                                  defaultValue={member.yellow_tickets}
                                  placeholder="0"
                                  aria-label={t("teams.ticketsAria", { player: member.character_name })}
                                />
                              </form>
                            </td>
                            <td className="nowrap">
                              <span className={`badge ${fresh ? "ok" : "err"}`}>
                                {fresh ? t("teams.ticketsFresh") : t("teams.ticketsStale")}
                              </span>
                              <div className="player-clan">
                                {member.tickets_updated_at
                                  ? t("teams.ticketsUpdatedOn", {
                                      date: formatDate(member.tickets_updated_at, locale),
                                    })
                                  : t("teams.ticketsNever")}
                              </div>
                            </td>
                            <td className="nowrap">
                              <span className="badge">{member.current_server_label ?? "—"}</span>
                            </td>
                            <td className="nowrap">
                              <form action={unlinkExternalTeamMemberAction} className="inline-form">
                                <input type="hidden" name="characterId" value={member.character_id} />
                                <input type="hidden" name="serverId" value={selected.id} />
                                <input
                                  type="hidden"
                                  name="redirectTo"
                                  value={`/teams?server=${selected.code}`}
                                />
                                <ConfirmButton message={t("teams.externalRemoveConfirm")}>
                                  {t("common.remove")}
                                </ConfirmButton>
                              </form>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </>
  );
}
