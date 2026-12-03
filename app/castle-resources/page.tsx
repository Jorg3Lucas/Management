import Link from "next/link";
import type { Metadata } from "next";
import { accessibleServers, canEditServer, requireUser } from "@/lib/auth";
import { addCastleResourceAction, removeCastleResourceAction, updateCastleResourceAction } from "./actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/ui";
import { castleResourceEntries, castleResourceUpdatedAt, type CastleResourceEntry } from "@/lib/castle-resources";
import { castleMonthStart, castleMonthTitle, shiftMonth } from "@/lib/castle-prizes";
import { formatNumber } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { formatDate, formatDateTime } from "@/lib/time";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("castleRes.metadata") };
}

export const dynamic = "force-dynamic";

type SearchParams = {
  server?: string;
  month?: string;
  ok?: string;
  error?: string;
};

export default async function CastleResourcesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();
  const { locale, t } = await getT();
  const params = await searchParams;

  const managed = accessibleServers(user).filter((server) => canEditServer(user, server.id));
  const requested = (params.server ?? "").toUpperCase();
  const selected = managed.find((server) => server.code === requested) ?? managed[0] ?? null;

  // O livro de recursos é mensal, como o baú do castelo.
  const currentMonth = castleMonthStart();
  const monthStart = castleMonthStart(params.month ?? currentMonth);

  const entries = selected ? castleResourceEntries(selected.id, monthStart) : [];
  const totalDarksteel = entries.reduce((total, entry) => total + entry.darksteel, 0);
  const totalGold = entries.reduce((total, entry) => total + entry.gold, 0);
  const updatedAt = selected ? castleResourceUpdatedAt(selected.id, monthStart) : null;

  // Cada recurso tem sua própria coluna, então só entram nela os lançamentos
  // que realmente movimentaram aquele recurso.
  const darksteelEntries = entries.filter((entry) => entry.darksteel > 0);
  const goldEntries = entries.filter((entry) => entry.gold > 0);

  const monthHref = (month: string) => `/castle-resources?server=${selected?.code ?? ""}&month=${month}`;
  const returnTo = monthHref(monthStart);

  // Coluna de um recurso: total no topo e, abaixo, os lançamentos que o movimentaram.
  const resourceColumn = (
    tone: "res-ds" | "res-gold",
    title: string,
    total: number,
    rows: CastleResourceEntry[],
    amountOf: (entry: CastleResourceEntry) => number,
  ) => (
    <section className={`card res-card ${tone}`}>
      <div className="card-head res-head">
        <div className="res-head-main">
          <span className="res-dot" aria-hidden="true" />
          <div>
            <div className="res-title">{title}</div>
            <div className="card-sub">{t("castleRes.entriesBadge", { count: formatNumber(rows.length, locale) })}</div>
          </div>
        </div>
        <div className="res-total">{formatNumber(total, locale)}</div>
      </div>

      <div className="res-list">
        {rows.length === 0 ? (
          <div className="empty res-empty">{t("castleRes.empty")}</div>
        ) : (
          rows.map((entry) => (
            <details className="res-item" key={`${tone}-${entry.id}`}>
              <summary className="res-item-summary" title={t("castleRes.edit")}>
                <span className="res-item-info">
                  <span className="res-item-label">
                    {entry.label ? entry.label : <span className="muted">{t("castleRes.noLabel")}</span>}
                  </span>
                  <span className="res-item-date mono">{formatDate(entry.created_at, locale)}</span>
                </span>
                <span className="res-item-side">
                  <span className="res-amount">{formatNumber(amountOf(entry), locale)}</span>
                  <span className="res-item-hint">{t("castleRes.edit")}</span>
                  <span className="res-chevron" aria-hidden="true">
                    ▾
                  </span>
                </span>
              </summary>

              <div className="res-item-body">
                <form action={updateCastleResourceAction} className="res-edit-form">
                  <input type="hidden" name="serverId" value={selected?.id ?? ""} />
                  <input type="hidden" name="month" value={monthStart} />
                  <input type="hidden" name="entryId" value={entry.id} />
                  <input type="hidden" name="redirectTo" value={returnTo} />

                  <div className="field res-edit-label">
                    <label htmlFor={`${tone}-label-${entry.id}`}>{t("castleRes.label")}</label>
                    <input
                      id={`${tone}-label-${entry.id}`}
                      name="label"
                      type="text"
                      maxLength={80}
                      defaultValue={entry.label}
                      placeholder={t("castleRes.labelPlaceholder")}
                    />
                  </div>
                  <div className="field res-field-ds">
                    <label htmlFor={`${tone}-ds-${entry.id}`}>{t("castleRes.darksteel")}</label>
                    <input
                      id={`${tone}-ds-${entry.id}`}
                      name="darksteel"
                      type="text"
                      inputMode="numeric"
                      defaultValue={entry.darksteel || ""}
                      placeholder="0"
                    />
                  </div>
                  <div className="field res-field-gold">
                    <label htmlFor={`${tone}-gold-${entry.id}`}>{t("castleRes.gold")}</label>
                    <input
                      id={`${tone}-gold-${entry.id}`}
                      name="gold"
                      type="text"
                      inputMode="numeric"
                      defaultValue={entry.gold || ""}
                      placeholder="0"
                    />
                  </div>
                  <div className="res-edit-actions">
                    <button className="btn sm primary" type="submit">
                      {t("castleRes.save")}
                    </button>
                  </div>
                </form>

                <form action={removeCastleResourceAction} className="res-remove-form">
                  <input type="hidden" name="serverId" value={selected?.id ?? ""} />
                  <input type="hidden" name="month" value={monthStart} />
                  <input type="hidden" name="entryId" value={entry.id} />
                  <input type="hidden" name="redirectTo" value={returnTo} />
                  <ConfirmButton message={t("castleRes.removeConfirm")}>{t("castleRes.remove")}</ConfirmButton>
                </form>
              </div>
            </details>
          ))
        )}
      </div>
    </section>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">{t("castleRes.eyebrow")}</p>
          <h1 className="page-title">{t("castleRes.title")}</h1>
          <p className="page-sub">{t("castleRes.sub")}</p>
        </div>
        <div className="head-actions">
          {managed.map((server) => (
            <Link
              key={server.id}
              className={`btn sm${selected?.id === server.id ? " primary" : " ghost"}`}
              href={`/castle-resources?server=${server.code}&month=${monthStart}`}
            >
              {server.label}
            </Link>
          ))}
        </div>
      </div>

      <Flash ok={params.ok} error={params.error} />

      {managed.length === 0 ? <div className="alert warn">{t("gest.noServers")}</div> : null}

      {selected ? (
        <>
          <div className="res-toolbar">
            <div className="res-toolbar-group">
              <Link className="btn sm ghost" href={monthHref(shiftMonth(monthStart, -1))} aria-label={t("castle.prevMonth")}>
                ←
              </Link>
              <span className="badge gold">{castleMonthTitle(monthStart, locale)}</span>
              <Link className="btn sm ghost" href={monthHref(shiftMonth(monthStart, 1))} aria-label={t("castle.nextMonth")}>
                →
              </Link>
              {monthStart === currentMonth ? <span className="badge">{t("castle.thisMonth")}</span> : null}
              {monthStart !== currentMonth ? (
                <Link className="btn sm" href={monthHref(currentMonth)}>
                  {t("castle.goCurrent")}
                </Link>
              ) : null}
            </div>
            <div className="res-toolbar-group">
              <span className="badge">{t("castleRes.entriesBadge", { count: formatNumber(entries.length, locale) })}</span>
              {updatedAt ? (
                <span className="small muted">{t("castle.savedAt", { date: formatDateTime(updatedAt, locale) })}</span>
              ) : (
                <span className="small muted">{t("castle.notDistributed")}</span>
              )}
            </div>
          </div>

          <section className="card">
            <div className="card-head">
              <div>
                <div className="card-title">{t("castleRes.addTitle")}</div>
                <div className="card-sub">{t("castleRes.addSub")}</div>
              </div>
            </div>
            <div className="card-body">
              <form action={addCastleResourceAction} className="res-form">
                <input type="hidden" name="serverId" value={selected.id} />
                <input type="hidden" name="month" value={monthStart} />
                <input type="hidden" name="redirectTo" value={returnTo} />

                <div className="field res-form-label">
                  <label htmlFor="label">{t("castleRes.label")}</label>
                  <input
                    id="label"
                    name="label"
                    type="text"
                    maxLength={80}
                    placeholder={t("castleRes.labelPlaceholder")}
                  />
                </div>
                <div className="field res-field-ds">
                  <label htmlFor="darksteel">{t("castleRes.darksteel")}</label>
                  <input id="darksteel" name="darksteel" type="text" inputMode="numeric" placeholder="0" />
                </div>
                <div className="field res-field-gold">
                  <label htmlFor="gold">{t("castleRes.gold")}</label>
                  <input id="gold" name="gold" type="text" inputMode="numeric" placeholder="0" />
                </div>
                <button className="btn primary res-form-submit" type="submit">
                  {t("castleRes.add")}
                </button>
              </form>
            </div>
          </section>

          <div className="res-grid">
            {resourceColumn("res-ds", t("castleRes.darksteel"), totalDarksteel, darksteelEntries, (entry) => entry.darksteel)}
            {resourceColumn("res-gold", t("castleRes.gold"), totalGold, goldEntries, (entry) => entry.gold)}
          </div>

          <div className="res-foot">
            <span className="small muted">{t("castleRes.footer")}</span>
          </div>
        </>
      ) : null}
    </>
  );
}
