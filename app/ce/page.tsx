import Link from "next/link";
import type { Metadata } from "next";
import { accessibleServers, canEditServer, requireUser } from "@/lib/auth";
import { CeDonationsBoard, type CeDonationRow, type CeGuestOption } from "@/components/CeDonationsBoard";
import { Flash, StatCard } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { formatDateTime } from "@/lib/time";
import {
  CE_EXPEDITIONS,
  CE_GHOST_TRADE_TAX,
  CE_GHOST_TRADE_TAX_ROUNDED,
  CE_RUNS,
  ceAlliedClans,
  ceDonors,
  ceGuestCandidates,
  ceRunCounts,
  ceSummary,
  ceWeekStart,
  ceWeekTitle,
  epicStatues,
  getCePlan,
  listCePlans,
  shiftWeek,
} from "@/lib/ce";
import { AutoSave } from "@/components/AutoSave";
import { saveCePlanAction } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("ce.metadata") };
}

export const dynamic = "force-dynamic";

type SearchParams = {
  server?: string;
  week?: string;
  clan?: string;
  don?: string;
  kind?: string;
  ok?: string;
  error?: string;
};

export default async function CePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();
  const { locale, t } = await getT();
  const params = await searchParams;

  const managed = accessibleServers(user).filter((server) => canEditServer(user, server.id));
  const requested = (params.server ?? "").toUpperCase();
  const selected = managed.find((server) => server.code === requested) ?? managed[0] ?? null;

  const currentWeek = ceWeekStart();
  const weekStart = ceWeekStart(params.week ?? currentWeek);

  const weeks = selected ? listCePlans(selected.id) : [];
  const alliedClans = selected ? ceAlliedClans(selected.id) : [];
  const clanPlans = alliedClans.map((clan) => {
    const plan = getCePlan(selected!.id, weekStart, clan.id);
    const summary = ceSummary(plan.runs);
    const donors = ceDonors(selected!.id, clan.id, plan.id);
    return {
      clan,
      plan,
      summary,
      donors,
      donated: donors.filter((donor) => donor.gold_done === 1).length,
      expected: plan.participants > 0 ? summary.requiredGold / plan.participants : 0,
    };
  });

  const activeClan =
    clanPlans.find((entry) => String(entry.clan.id) === params.clan) ?? clanPlans[0] ?? null;
  const donationFilter =
    params.don === "done" ? "done" : params.don === "pending" ? "pending" : "all";
  const donorScope =
    params.kind === "members" ? "members" : params.kind === "guests" ? "guests" : "all";
  const activeHistory = activeClan
    ? weeks.filter((entry) => entry.clan_id === activeClan.clan.id)
    : [];

  // Gente de outro clã aliado que pode entrar na CE desta semana como convidada.
  const guestCandidates =
    selected && activeClan ? ceGuestCandidates(selected.id, activeClan.clan.id) : [];

  const donParam = donationFilter === "all" ? "" : `&don=${donationFilter}`;
  const kindParam = donorScope === "all" ? "" : `&kind=${donorScope}`;
  const filterParams = `${donParam}${kindParam}`;
  const weekHref = (week: string) =>
    `/ce?server=${selected?.code ?? ""}&week=${week}${filterParams}`;
  const clanHref = (clanId: number, week = weekStart) =>
    `/ce?server=${selected?.code ?? ""}&week=${week}&clan=${clanId}${filterParams}`;
  const donationHref = (don: string) =>
    `/ce?server=${selected?.code ?? ""}&week=${weekStart}&clan=${activeClan?.clan.id ?? ""}${
      don === "all" ? "" : `&don=${don}`
    }${kindParam}`;
  const scopeHref = (kind: string) =>
    `/ce?server=${selected?.code ?? ""}&week=${weekStart}&clan=${activeClan?.clan.id ?? ""}${donParam}${
      kind === "all" ? "" : `&kind=${kind}`
    }`;

  // Membros do próprio clã x convidados de clãs aliados.
  const clanDonors = activeClan ? activeClan.donors.filter((donor) => donor.is_guest !== 1) : [];
  const guestDonors = activeClan ? activeClan.donors.filter((donor) => donor.is_guest === 1) : [];
  const scopedDonors =
    donorScope === "members"
      ? clanDonors
      : donorScope === "guests"
        ? guestDonors
        : (activeClan?.donors ?? []);
  const donatedInScope = scopedDonors.filter((donor) => donor.gold_done === 1).length;
  const goldInScope = scopedDonors.reduce((total, donor) => total + donor.gold_amount, 0);
  const expectedInScope =
    (activeClan?.expected ?? 0) * scopedDonors.length;
  const pendingDonors = scopedDonors.filter((donor) => donor.gold_done !== 1);
  const pendingShown = pendingDonors.slice(0, 8);
  const pendingRest = pendingDonors.length - pendingShown.length;
  const returnTo = activeClan ? clanHref(activeClan.clan.id) : weekHref(weekStart);

  const runCounts = activeClan ? ceRunCounts(activeClan.plan.runs) : { running: 0, double: 0 };
  const donationPercent =
    expectedInScope > 0 ? Math.min(100, Math.round((goldInScope / expectedInScope) * 100)) : 0;

  const donationRows: CeDonationRow[] = scopedDonors.map((donor) => ({
    character_id: donor.character_id,
    name: donor.name,
    power_score: donor.power_score,
    clan_name: donor.clan_name,
    is_guest: donor.is_guest,
    gold_done: donor.gold_done,
    gold_amount: donor.gold_amount,
  }));
  const guestOptions: CeGuestOption[] = guestCandidates.map((candidate) => ({
    id: candidate.id,
    name: candidate.name,
    power_score: candidate.power_score,
    clan_name: candidate.clan_name,
  }));

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">{t("nav.operation")}</p>
          <h1 className="page-title">{t("ce.title")}</h1>
          <p className="page-sub">{t("ce.sub")}</p>
        </div>
        <div className="head-actions">
          {managed.slice(0, 6).map((server) => (
            <Link
              key={server.id}
              className={`btn sm${selected?.id === server.id ? " primary" : " ghost"}`}
              href={`/ce?server=${server.code}&week=${weekStart}`}
            >
              {server.label}
            </Link>
          ))}
        </div>
      </div>

      <Flash ok={params.ok} error={params.error} />

      {managed.length === 0 ? <div className="alert warn">{t("gest.noEditServers")}</div> : null}

      {selected ? (
        <>
          <div className="row" style={{ marginBottom: 16, flexWrap: "wrap" }}>
            <Link
              className="btn sm ghost"
              href={activeClan ? clanHref(activeClan.clan.id, shiftWeek(weekStart, -1)) : weekHref(shiftWeek(weekStart, -1))}
              aria-label={t("week.prev")}
            >
              ←
            </Link>
            <span className="badge gold">{ceWeekTitle(weekStart, locale)}</span>
            {weekStart === currentWeek ? <span className="badge">{t("week.current")}</span> : null}
            <Link
              className="btn sm ghost"
              href={activeClan ? clanHref(activeClan.clan.id, shiftWeek(weekStart, 1)) : weekHref(shiftWeek(weekStart, 1))}
              aria-label={t("week.next")}
            >
              →
            </Link>
            {weekStart !== currentWeek ? (
              <Link className="btn sm" href={activeClan ? clanHref(activeClan.clan.id, currentWeek) : weekHref(currentWeek)}>
                {t("week.goCurrent")}
              </Link>
            ) : null}
            <form className="filters" action="/ce" method="get" style={{ margin: 0 }}>
              <input type="hidden" name="server" value={selected.code} />
              {activeClan ? <input type="hidden" name="clan" value={activeClan.clan.id} /> : null}
              <input type="date" name="week" defaultValue={weekStart} aria-label={t("week.openAria")} />
              <button className="btn sm" type="submit">
                {t("week.open")}
              </button>
            </form>
          </div>

          {clanPlans.length === 0 ? (
            <div className="alert warn">
              <div className="spread" style={{ gap: 10, flexWrap: "wrap" }}>
                <span>{t("ce.noAllied", { server: selected.label })}</span>
                <Link className="btn sm" href="/clans">
                  {t("castle.openClans")}
                </Link>
              </div>
            </div>
          ) : (
            <>
              <section className="card" style={{ marginBottom: 16 }}>
                <div className="card-head">
                  <div>
                    <div className="card-title">{t("ce.clanPlans")}</div>
                    <div className="card-sub">{t("ce.clanPlansSub")}</div>
                  </div>
                  <div className="row" style={{ gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                    <Link
                      className={`btn sm ${donationFilter === "all" ? "primary" : "ghost"}`}
                      href={donationHref("all")}
                    >
                      {t("ce.filterAll")}
                    </Link>
                    <Link
                      className={`btn sm ${donationFilter === "done" ? "primary" : "ghost"}`}
                      href={donationHref("done")}
                    >
                      {t("ce.filterDone")}
                    </Link>
                    <Link
                      className={`btn sm ${donationFilter === "pending" ? "primary" : "ghost"}`}
                      href={donationHref("pending")}
                    >
                      {t("ce.filterPending")}
                    </Link>
                    <span className="badge">{t("ce.clanCount", { count: clanPlans.length })}</span>
                  </div>
                </div>
                <div className="card-body">
                  <div className="ce-clan-grid">
                    {clanPlans.map((entry) => {
                      const active = activeClan?.clan.id === entry.clan.id;
                      const percent =
                        entry.plan.participants > 0
                          ? Math.min(100, Math.round((entry.donated / entry.plan.participants) * 100))
                          : 0;
                      return (
                        <div key={entry.clan.id} className={`ce-clan-card${active ? " is-active" : ""}`}>
                          <div className="spread" style={{ gap: 8 }}>
                            <Link className="player-name" href={clanHref(entry.clan.id)}>
                              {entry.clan.name}
                            </Link>
                            {active ? <span className="badge gold">{t("ce.open")}</span> : null}
                          </div>

                          <dl className="ce-clan-figures">
                            <div>
                              <dt>{t("clans.colMembers")}</dt>
                              <dd>{formatNumber(entry.clan.members, locale)}</dd>
                            </div>
                            <div>
                              <dt>{t("ce.colStatues")}</dt>
                              <dd>{formatNumber(entry.summary.statues, locale)}</dd>
                            </div>
                            <div>
                              <dt>{t("ce.colDsEnergy")}</dt>
                              <dd>
                                {formatNumber(entry.summary.darksteel, locale)} /{" "}
                                {formatNumber(entry.summary.energy, locale)}
                              </dd>
                            </div>
                            <div>
                              <dt>{t("ce.colGoldGt")}</dt>
                              <dd>{formatNumber(Math.round(entry.summary.requiredGold), locale)}</dd>
                            </div>
                          </dl>

                          <div className="ce-clan-donations">
                            <div className="spread" style={{ gap: 8 }}>
                              <span className="small muted">
                                {t("ce.clanProgress", {
                                  donated: formatNumber(entry.donated, locale),
                                  participants: formatNumber(entry.plan.participants, locale),
                                })}
                              </span>
                              <span className="badge">{percent}%</span>
                            </div>
                            <div className="ce-meter" aria-hidden="true">
                              <span style={{ width: `${percent}%` }} />
                            </div>
                          </div>

                          <Link className="btn sm ghost" href={clanHref(entry.clan.id)}>
                            {t("ce.openAction")} →
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              {activeClan ? (
                <>
                  <div className="row" style={{ marginBottom: 12 }}>
                    <span className="badge gold">{activeClan.clan.name}</span>
                    <span className="small muted">
                      {t("ce.clanLine", {
                        members: formatNumber(activeClan.clan.members, locale),
                        week: ceWeekTitle(weekStart, locale),
                      })}
                    </span>
                    {activeClan.plan.updatedAt ? (
                      <span className="small muted">
                        {t("castle.savedAt", { date: formatDateTime(activeClan.plan.updatedAt, locale) })}
                      </span>
                    ) : (
                      <span className="small muted">{t("ce.notSaved")}</span>
                    )}
                  </div>

                  <div className="stat-grid">
                    <StatCard
                      tone="gold"
                      label={t("ce.statStatues")}
                      value={formatNumber(activeClan.summary.statues, locale)}
                      foot={t("ce.statStatuesFoot", { clan: activeClan.clan.name })}
                    />
                    <StatCard
                      tone="violet"
                      label={t("ce.statDarksteel")}
                      value={formatNumber(activeClan.summary.darksteel, locale)}
                      foot={t("ce.statEnergyFoot", {
                        energy: formatNumber(activeClan.summary.energy, locale),
                      })}
                    />
                    <StatCard
                      tone="metal"
                      label={t("ce.statGold")}
                      value={formatNumber(Math.round(activeClan.summary.requiredGold), locale)}
                      foot={t("ce.statGoldFoot", {
                        gold: formatNumber(activeClan.summary.gold, locale),
                      })}
                    />
                    <StatCard
                      tone="cyan"
                      label={t("ce.statRuns")}
                      value={`${formatNumber(runCounts.running, locale)}/${CE_EXPEDITIONS.length}`}
                      foot={t("ce.statRunsFoot", { double: formatNumber(runCounts.double, locale) })}
                    />
                    <StatCard
                      label={t("ce.participantsLabel")}
                      value={formatNumber(activeClan.plan.participants, locale)}
                      foot={t("ce.statParticipantsFoot", {
                        members: formatNumber(activeClan.clan.members, locale),
                      })}
                    />
                    <StatCard
                      label={t("ce.collected")}
                      value={formatNumber(goldInScope, locale)}
                      foot={t("ce.statCollectedFoot", {
                        gold: formatNumber(expectedInScope, locale),
                        percent: donationPercent,
                      })}
                    />
                    <StatCard
                      label={t("ce.statExpected")}
                      value={
                        activeClan.expected > 0
                          ? formatNumber(Math.round(activeClan.expected), locale)
                          : "—"
                      }
                      foot={t("ce.statExpectedFoot", {
                        count: formatNumber(activeClan.plan.participants, locale),
                      })}
                    />
                    <StatCard
                      label={t("ce.statPending")}
                      value={formatNumber(pendingDonors.length, locale)}
                      foot={t("ce.statPendingFoot", {
                        percent: donationPercent,
                      })}
                    />
                  </div>

                  <div className="ce-detail-grid">
                    <section className="card">
                      <div className="card-head">
                        <div>
                          <div className="card-title">{t("ce.planTitle")}</div>
                          <div className="card-sub">{t("ce.onlyClan", { clan: activeClan.clan.name })}</div>
                        </div>
                        <span className="badge">
                          {t("ce.participantCount", { count: formatNumber(activeClan.plan.participants, locale) })}
                        </span>
                      </div>

                      <form action={saveCePlanAction}>
                        <AutoSave />
                        <input type="hidden" name="serverId" value={selected.id} />
                        <input type="hidden" name="clanId" value={activeClan.clan.id} />
                        <input type="hidden" name="week" value={weekStart} />
                        <input type="hidden" name="redirectTo" value={returnTo} />

                        <div className="card-body row" style={{ gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
                          <label className="mini-field narrow">
                            <span>{t("ce.participantsLabel")}</span>
                            <input
                              name="participants"
                              type="number"
                              min={0}
                              max={500}
                              step={1}
                              defaultValue={activeClan.plan.participants}
                              style={{ maxWidth: 120 }}
                            />
                          </label>
                          <span className="small muted" style={{ flex: "1 1 240px" }}>
                            {t("ce.participantsHint", {
                              members: formatNumber(activeClan.clan.members, locale),
                              amount:
                                activeClan.plan.participants > 0
                                  ? formatNumber(Math.round(activeClan.expected), locale)
                                  : "—",
                            })}
                          </span>
                        </div>

                        <div className="table-wrap">
                          <table className="data">
                            <thead>
                              <tr>
                                <th>CE</th>
                                <th>{t("ce.colExpedition")}</th>
                                <th>{t("ce.colClanPlan")}</th>
                                <th className="num">{t("ce.colStatues")}</th>
                                <th className="num">{t("ce.colDsEnergy")}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {CE_EXPEDITIONS.map((ce) => {
                                const run = activeClan.plan.runs[ce.no] ?? "x0";
                                return (
                                  <tr key={ce.no}>
                                    <td style={{ fontWeight: 700 }}>CE{ce.no}</td>
                                    <td>{ce.name}</td>
                                    <td>
                                      {/* React 19 zera os campos não controlados depois da server action e o
                                          <select> não reassume o novo defaultValue: a key faz o elemento ser
                                          recriado com o run salvo (e ao trocar de semana/clã). */}
                                      <select
                                        key={`${weekStart}-${activeClan.clan.id}-${run}`}
                                        name={`run_${ce.no}`}
                                        defaultValue={run}
                                        aria-label={t("ce.runsAria", { clan: activeClan.clan.name, no: ce.no })}
                                      >
                                        {CE_RUNS.map((option) => (
                                          <option key={option.value} value={option.value}>
                                            {option.value} · {t(`ce.run.${option.value === "x0" ? "none" : option.value === "x1" ? "one" : "two"}`)}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                    <td className="num mono">{formatNumber(epicStatues(ce.no, run), locale)}</td>
                                    <td className="num mono">
                                      {run === "x0"
                                        ? "—"
                                        : formatNumber(ce.no * 125_000, locale)}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        <div className="panel-body" style={{ display: "grid", gap: 6 }}>
                          <span className="small muted">
                            {t("ce.footer", {
                              statues: formatNumber(activeClan.summary.statues, locale),
                              ds: formatNumber(activeClan.summary.darksteel, locale),
                              energy: formatNumber(activeClan.summary.energy, locale),
                              gold: formatNumber(activeClan.summary.gold, locale),
                              gt: formatNumber(Math.round(activeClan.summary.requiredGold), locale),
                            })}
                          </span>
                          <span className="small muted">
                            {t("ce.ghostTradeNote", {
                              tax: Math.round(CE_GHOST_TRADE_TAX * 100),
                              rounded: Math.round(CE_GHOST_TRADE_TAX_ROUNDED * 100),
                            })}
                          </span>
                        </div>
                      </form>
                    </section>

                    <CeDonationsBoard
                      serverId={selected.id}
                      clanId={activeClan.clan.id}
                      clanName={activeClan.clan.name}
                      weekStart={weekStart}
                      weekLabel={ceWeekTitle(weekStart, locale)}
                      redirectTo={returnTo}
                      expected={activeClan.expected}
                      filter={donationFilter}
                      scope={donorScope}
                      filterHrefs={{
                        all: donationHref("all"),
                        done: donationHref("done"),
                        pending: donationHref("pending"),
                      }}
                      scopeHrefs={{
                        all: scopeHref("all"),
                        members: scopeHref("members"),
                        guests: scopeHref("guests"),
                      }}
                      donors={donationRows}
                      counts={{
                        all: scopedDonors.length,
                        done: donatedInScope,
                        pending: scopedDonors.length - donatedInScope,
                      }}
                      scopeCounts={{
                        all: activeClan.donors.length,
                        members: clanDonors.length,
                        guests: guestDonors.length,
                      }}
                      guestCandidates={guestOptions}
                    />
                  </div>

                  <details className="panel" style={{ marginTop: 16 }}>
                    <summary>
                      {t("ce.historyTitle", {
                        clan: activeClan.clan.name,
                        count: formatNumber(activeHistory.length, locale),
                      })}
                    </summary>
                    {activeHistory.length > 0 ? (
                      <div className="list">
                        {activeHistory.map((entry) => (
                          <div key={entry.id} className="list-row">
                            <div>
                              <Link className="player-name" href={clanHref(activeClan.clan.id, entry.week_start)}>
                                {ceWeekTitle(entry.week_start, locale)}
                              </Link>
                              <div className="small muted">
                                {t("ce.historyLine", {
                                  statues: formatNumber(entry.statues, locale),
                                  gold: entry.donors_gold,
                                  participants: entry.participants,
                                  count: formatNumber(entry.participants, locale),
                                })}
                              </div>
                            </div>
                            <Link className="btn sm ghost" href={clanHref(activeClan.clan.id, entry.week_start)}>
                              {t("ce.openAction")}
                            </Link>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="panel-body">
                        <p className="small muted" style={{ margin: 0 }}>
                          {t("ce.historyEmpty")}
                        </p>
                      </div>
                    )}
                  </details>
                </>
              ) : null}
            </>
          )}
        </>
      ) : null}
    </>
  );
}
