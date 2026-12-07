import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { formatNumber, formatPower } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { movesFromServer, movesToServer } from "@/lib/players";
import { getServerById, listCharacters, topCharacters } from "@/lib/queries";
import { formatDateTime } from "@/lib/time";
import { EmptyState, StatCard, SyncBadge } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { t } = await getT();
  const { id } = await params;
  const server = getServerById(Number(id));
  return { title: server ? t("serverDetail.metadataName", { name: server.label }) : t("serverDetail.metadata") };
}

export default async function ServerDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  await requireAdmin();
  const { locale, t } = await getT();
  const { id } = await params;
  const query = await searchParams;
  const serverId = Number(id);

  if (!Number.isFinite(serverId)) notFound();
  const server = getServerById(serverId);
  if (!server) notFound();

  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const ranking = listCharacters({ serverIds: [server.id], serverId: server.id, sort: "rank", page, pageSize: 100 });
  const top = topCharacters(server.id, 1)[0];
  const moves = movesFromServer(server.id, 30);
  const destinations = new Set(moves.map((move) => move.to_server_id)).size;
  const arrivals = movesToServer(server.id, 30);
  const origins = new Set(arrivals.map((move) => move.from_server_id)).size;

  const pageHref = (target: number) =>
    target > 1 ? `/servers/${server.id}?page=${target}` : `/servers/${server.id}`;

  return (
    <>
      <div className="page-head">
        <div>
          <div className="row small muted" style={{ marginBottom: 6 }}>
            <Link href="/servers">{t("nav.servers")}</Link>
            <span>/</span>
            <span>{server.group_name}</span>
          </div>
          <h1 className="page-title">{server.label}</h1>
          <p className="page-sub">
            {t("serverDetail.sub", { server: server.label, code: server.code })}
          </p>
        </div>
        <div className="head-actions">
          <SyncBadge status={server.last_sync_status} locale={locale} />
          <Link className="btn sm ghost" href={`/players?server=${server.code}`}>
            {t("serverDetail.openFullRanking")}
          </Link>
        </div>
      </div>

      <div className="stat-grid">
        <StatCard
          tone="gold"
          label={t("serverDetail.statPlayers")}
          value={formatNumber(ranking.total, locale)}
          foot={t("serverDetail.statPlayersFoot")}
        />
        <StatCard
          tone="violet"
          label={t("dash.maxPower")}
          value={top ? formatPower(top.peak_power, locale) : "—"}
          foot={t("clanDetail.topPowerFoot")}
        />
        <StatCard
          tone="ok"
          label={t("serverDetail.statEntering")}
          value={arrivals.length}
          foot={t("serverDetail.statEnteringFoot", { servers: origins })}
        />
        <StatCard
          tone="cyan"
          label={t("serverDetail.statLeaving")}
          value={moves.length}
          foot={t("serverDetail.statLeavingFoot", { servers: destinations })}
        />
      </div>

      <section className="card" style={{ marginBottom: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">{t("serverDetail.ranking")}</div>
            <div className="card-sub">
              {server.last_sync_at
                ? t("serverDetail.rankingSub", { date: formatDateTime(server.last_sync_at, locale) })
                : t("serverDetail.rankingSubNever")}
            </div>
          </div>
          <span className="badge">{formatNumber(ranking.total, locale)}</span>
        </div>
        <div className="table-wrap">
          {ranking.rows.length === 0 ? (
            <EmptyState title={t("serverDetail.noRanking")}>{t("serverDetail.noRankingBody")}</EmptyState>
          ) : (
            <table className="data table-cards">
              <thead>
                <tr>
                  <th className="rank-cell">#</th>
                  <th>{t("common.player")}</th>
                  <th>{t("common.clan")}</th>
                  <th className="num">{t("players.colPower")}</th>
                  <th>{t("clanDetail.colSeen")}</th>
                </tr>
              </thead>
              <tbody>
                {ranking.rows.map((character, index) => {
                  const displayRank =
                    character.rank_position ?? (ranking.page - 1) * ranking.pageSize + index + 1;
                  return (
                    <tr key={character.id}>
                      <td className={`rank-cell${displayRank <= 3 ? " top" : ""}`}>{displayRank}</td>
                      <td className="cell-title">
                        <Link className="player-name" href={`/players/${character.id}`}>
                          {character.name}
                        </Link>
                      </td>
                      <td className="muted small" data-label={t("common.clan")}>
                        {character.clan ?? t("common.noClan")}
                      </td>
                      <td className="num mono" style={{ fontWeight: 650 }} data-label={t("players.colPower")}>
                        {formatPower(character.peak_power, locale)}
                      </td>
                      <td className="small muted nowrap" data-label={t("clanDetail.colSeen")}>
                        {character.last_seen_at ? formatDateTime(character.last_seen_at, locale) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <div className="spread" style={{ marginBottom: 16 }}>
        <span className="small muted">
          {t("players.pager", { page: ranking.page, pages: ranking.pages, size: ranking.pageSize })}
        </span>
        <div className="row">
          {ranking.page > 1 ? (
            <Link className="btn sm ghost" href={pageHref(ranking.page - 1)}>
              {t("players.prev")}
            </Link>
          ) : (
            <span className="btn sm ghost" style={{ opacity: 0.4 }}>
              {t("players.prev")}
            </span>
          )}
          {ranking.page < ranking.pages ? (
            <Link className="btn sm ghost" href={pageHref(ranking.page + 1)}>
              {t("players.next")}
            </Link>
          ) : (
            <span className="btn sm ghost" style={{ opacity: 0.4 }}>
              {t("players.next")}
            </span>
          )}
        </div>
      </div>

      <section className="card" style={{ marginBottom: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">{t("serverDetail.incomingTitle")}</div>
            <div className="card-sub">{t("serverDetail.incomingSub", { server: server.label })}</div>
          </div>
          {arrivals.length > 0 ? (
            <span className="badge ok">
              {t("serverDetail.incomingSummary", { count: arrivals.length, servers: origins })}
            </span>
          ) : null}
        </div>
        <div className="table-wrap">
          {arrivals.length === 0 ? (
            <EmptyState title={t("serverDetail.incomingEmpty")}>
              {t("serverDetail.incomingEmptyBody", { server: server.label })}
            </EmptyState>
          ) : (
            <table className="data">
              <thead>
                <tr>
                  <th>{t("common.player")}</th>
                  <th>{t("transfers.colOrigin")}</th>
                  <th>{t("transfers.colDetected")}</th>
                </tr>
              </thead>
              <tbody>
                {arrivals.map((move) => (
                  <tr key={move.id}>
                    <td style={{ fontWeight: 600 }}>
                      {move.character_id ? (
                        <Link href={`/players/${move.character_id}`}>{move.player_name}</Link>
                      ) : (
                        move.player_name
                      )}
                    </td>
                    <td>
                      <span className="badge">{move.from_label ?? "—"}</span>
                    </td>
                    <td className="small muted nowrap">{formatDateTime(move.detected_at, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <div className="card-title">{t("serverDetail.movesTitle")}</div>
            <div className="card-sub">{t("serverDetail.movesSub", { server: server.label })}</div>
          </div>
          {moves.length > 0 ? (
            <span className="badge warn">
              {t("serverDetail.movesSummary", { count: moves.length, servers: destinations })}
            </span>
          ) : null}
        </div>
        <div className="table-wrap">
          {moves.length === 0 ? (
            <EmptyState title={t("serverDetail.movesEmpty")}>
              {t("serverDetail.movesEmptyBody", { server: server.label })}
            </EmptyState>
          ) : (
            <table className="data">
              <thead>
                <tr>
                  <th>{t("common.player")}</th>
                  <th>{t("transfers.colTarget")}</th>
                  <th>{t("transfers.colDetected")}</th>
                </tr>
              </thead>
              <tbody>
                {moves.map((move) => (
                  <tr key={move.id}>
                    <td style={{ fontWeight: 600 }}>
                      {move.character_id ? (
                        <Link href={`/players/${move.character_id}`}>{move.player_name}</Link>
                      ) : (
                        move.player_name
                      )}
                    </td>
                    <td>
                      <span className="badge ok">{move.to_label}</span>
                    </td>
                    <td className="small muted nowrap">{formatDateTime(move.detected_at, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </>
  );
}
