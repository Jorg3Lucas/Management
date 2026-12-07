"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { addCeGuestAction, removeCeGuestAction, saveCeDonationAction } from "@/app/ce/actions";
import { AutoSave } from "@/components/AutoSave";
import { CopyPlayerName } from "@/components/CopyPlayerName";
import { useT } from "@/components/I18nProvider";
import { formatNumber } from "@/lib/format";
import { INTL_LOCALE, type Locale } from "@/lib/i18n/locales";

export type CeDonationRow = {
  character_id: number;
  name: string;
  power_score: number;
  clan_name: string;
  is_guest: number;
  gold_done: number;
  gold_amount: number;
};

export type CeGuestOption = {
  id: number;
  name: string;
  power_score: number;
  clan_name: string;
};

type Filter = "all" | "done" | "pending";
type Scope = "all" | "members" | "guests";

type Props = {
  serverId: number;
  clanId: number;
  clanName: string;
  weekStart: string;
  weekLabel: string;
  redirectTo: string;
  expected: number;
  filter: Filter;
  scope: Scope;
  filterHrefs: Record<Filter, string>;
  scopeHrefs: Record<Scope, string>;
  donors: CeDonationRow[];
  counts: Record<Filter, number>;
  scopeCounts: Record<Scope, number>;
  guestCandidates: CeGuestOption[];
};

const IMAGE_FONT = '"Inter", "Segoe UI", system-ui, sans-serif';

/** Corta o texto com reticências para caber na largura dada. */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/**
 * Monta o PNG do registro de doações da semana, pronto para publicar no
 * Discord: quem doou, quanto e quem ainda está pendente.
 */
function drawDonationImage(opts: {
  title: string;
  clanLabel: string;
  weekLabel: string;
  subtitle: string;
  labels: { player: string; clan: string; amount: string; status: string; done: string; pending: string };
  rows: { name: string; clan: string; amount: number; done: boolean }[];
  foot: string;
  locale: Locale;
}): HTMLCanvasElement {
  const scale = 2;
  const width = 1000;
  const pad = 48;
  const rowH = 44;
  const headerH = 262;
  const footerH = 78;
  const height = headerH + Math.max(opts.rows.length, 1) * rowH + footerH;

  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.scale(scale, scale);

  ctx.fillStyle = "#060811";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#0d1322";
  ctx.fillRect(16, 16, width - 32, height - 32);
  ctx.strokeStyle = "#26324e";
  ctx.lineWidth = 1;
  ctx.strokeRect(16.5, 16.5, width - 33, height - 33);

  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = "#a99bff";
  ctx.font = `600 13px ${IMAGE_FONT}`;
  ctx.fillText(opts.title.toUpperCase(), pad, 76);

  ctx.fillStyle = "#eef2ff";
  ctx.font = `700 38px ${IMAGE_FONT}`;
  ctx.fillText(fitText(ctx, opts.clanLabel, width - pad * 2), pad, 124);

  ctx.fillStyle = "#f5c453";
  ctx.font = `600 19px ${IMAGE_FONT}`;
  ctx.fillText(fitText(ctx, opts.weekLabel, width - pad * 2), pad, 158);

  ctx.fillStyle = "#9aa6c5";
  ctx.font = `400 15px ${IMAGE_FONT}`;
  ctx.fillText(fitText(ctx, opts.subtitle, width - pad * 2), pad, 186);

  ctx.strokeStyle = "#26324e";
  ctx.beginPath();
  ctx.moveTo(pad, 208.5);
  ctx.lineTo(width - pad, 208.5);
  ctx.stroke();

  const nameX = pad + 6;
  const nameMax = 340;
  const clanX = pad + 380;
  const clanMax = 200;
  const amountX = width - pad - 170;
  const statusX = width - pad;

  ctx.fillStyle = "#6e7a9e";
  ctx.font = `600 12px ${IMAGE_FONT}`;
  ctx.fillText(opts.labels.player.toUpperCase(), nameX, 238);
  ctx.fillText(opts.labels.clan.toUpperCase(), clanX, 238);
  ctx.textAlign = "right";
  ctx.fillText(opts.labels.amount.toUpperCase(), amountX, 238);
  ctx.fillText(opts.labels.status.toUpperCase(), statusX, 238);
  ctx.textAlign = "left";

  opts.rows.forEach((row, index) => {
    const y = headerH + index * rowH;
    if (index % 2 === 1) {
      ctx.fillStyle = "rgba(255,255,255,0.03)";
      ctx.fillRect(pad - 12, y, width - (pad - 12) * 2, rowH - 4);
    }

    ctx.fillStyle = "#eef2ff";
    ctx.font = `600 16px ${IMAGE_FONT}`;
    ctx.fillText(fitText(ctx, row.name, nameMax), nameX, y + 28);

    ctx.fillStyle = "#9aa6c5";
    ctx.font = `400 14px ${IMAGE_FONT}`;
    ctx.fillText(fitText(ctx, row.clan, clanMax), clanX, y + 28);

    ctx.textAlign = "right";
    ctx.fillStyle = row.done ? "#f5c453" : "#6e7a9e";
    ctx.font = `600 16px ${IMAGE_FONT}`;
    ctx.fillText(row.done ? formatNumber(row.amount, opts.locale) : "—", amountX, y + 28);

    ctx.fillStyle = row.done ? "#34d399" : "#fb7185";
    ctx.font = `600 13px ${IMAGE_FONT}`;
    ctx.fillText(row.done ? opts.labels.done : opts.labels.pending, statusX, y + 28);
    ctx.textAlign = "left";
  });

  const footY = headerH + Math.max(opts.rows.length, 1) * rowH + 30;
  ctx.strokeStyle = "#1a2439";
  ctx.beginPath();
  ctx.moveTo(pad, footY - 22.5);
  ctx.lineTo(width - pad, footY - 22.5);
  ctx.stroke();
  ctx.fillStyle = "#6e7a9e";
  ctx.font = `400 13px ${IMAGE_FONT}`;
  ctx.fillText(fitText(ctx, opts.foot, width - pad * 2), pad, footY);

  return canvas;
}

/**
 * Doações da CE: ouro personalizado por membro (salva sozinho), botão para
 * esconder os dados dos membros na tela e exportação do registro em PNG.
 */
export function CeDonationsBoard({
  serverId,
  clanId,
  clanName,
  weekStart,
  weekLabel,
  redirectTo,
  expected,
  filter,
  scope,
  filterHrefs,
  scopeHrefs,
  donors,
  counts,
  scopeCounts,
  guestCandidates,
}: Props) {
  const { locale, t } = useT();
  const [hidden, setHidden] = useState(false);

  // Convidados agrupados pelo clã de origem, na ordem em que chegaram.
  const guestGroups = useMemo(() => {
    const groups = new Map<string, CeGuestOption[]>();
    for (const candidate of guestCandidates) {
      const list = groups.get(candidate.clan_name) ?? [];
      list.push(candidate);
      groups.set(candidate.clan_name, list);
    }
    return Array.from(groups.entries());
  }, [guestCandidates]);

  const visible = useMemo(
    () =>
      donors.filter((donor) =>
        filter === "done" ? donor.gold_done === 1 : filter === "pending" ? donor.gold_done !== 1 : true,
      ),
    [donors, filter],
  );

  const collected = donors.reduce((total, donor) => total + donor.gold_amount, 0);
  const donatedCount = donors.filter((donor) => donor.gold_done === 1).length;
  const pending = donors.filter((donor) => donor.gold_done !== 1);
  const expectedTotal = expected * donors.length;
  const percent = expectedTotal > 0 ? Math.min(100, Math.round((collected / expectedTotal) * 100)) : 0;

  function exportImage() {
    if (visible.length === 0) {
      window.alert(t("ce.exportEmpty"));
      return;
    }

    const generated = new Intl.DateTimeFormat(INTL_LOCALE[locale], { dateStyle: "short" }).format(
      new Date(),
    );
    const canvas = drawDonationImage({
      title: t("ce.exportTitle"),
      clanLabel: clanName,
      weekLabel,
      subtitle: t("ce.exportSub", {
        donated: formatNumber(donatedCount, locale),
        total: formatNumber(donors.length, locale),
        gold: formatNumber(collected, locale),
        expected: formatNumber(expectedTotal, locale),
      }),
      labels: {
        player: t("common.player"),
        clan: t("common.clan"),
        amount: t("ce.colAmount"),
        status: t("ce.colStatus"),
        done: t("ce.filterDone"),
        pending: t("ce.filterPending"),
      },
      rows: visible.map((donor) => ({
        name: donor.name,
        clan: donor.is_guest === 1 ? donor.clan_name : "",
        amount: donor.gold_amount,
        done: donor.gold_done === 1,
      })),
      foot: `${t("ce.exportFoot", { count: formatNumber(visible.length, locale) })} · ${generated}`,
      locale,
    });

    canvas.toBlob((blob) => {
      if (!blob) return;
      const slug = `${clanName}-${weekStart}`
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ce-donations-${slug}.png`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    }, "image/png");
  }

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <div className="card-title">{t("ce.donationsTitle")}</div>
          <div className="card-sub">
            {t("ce.donationsSub", {
              clan: clanName,
              amount: expected > 0 ? formatNumber(Math.round(expected), locale) : "—",
            })}
          </div>
        </div>
        <div className="ce-head-actions">
          <button
            type="button"
            className={`btn sm ${hidden ? "primary" : "ghost"}`}
            onClick={() => setHidden((value) => !value)}
            title={t("ce.hideHint")}
            aria-pressed={hidden}
          >
            {hidden ? t("ce.hideShow") : t("ce.hideAction")}
          </button>
          <button
            type="button"
            className="btn sm"
            onClick={exportImage}
            disabled={visible.length === 0}
            title={t("ce.exportHint")}
          >
            {t("ce.exportAction")}
          </button>
        </div>
      </div>

      <div className="card-body tight">
        <div className="ce-donation-summary">
          <div className="ce-meter-block">
            <div className="spread" style={{ gap: 8 }}>
              <span className="small muted">{t("ce.collected")}</span>
              <span className="mono small">
                {formatNumber(collected, locale)} / {formatNumber(expectedTotal, locale)}
              </span>
            </div>
            <div className="ce-meter" aria-hidden="true">
              <span style={{ width: `${percent}%` }} />
            </div>
          </div>

          <div className="ce-donation-stats">
            <span className="badge ok">
              {t("ce.filterDone")} · {formatNumber(donatedCount, locale)}
            </span>
            <span className="badge warn">
              {t("ce.filterPending")} · {formatNumber(donors.length - donatedCount, locale)}
            </span>
            <span className="badge gold">{percent}%</span>
          </div>

          {donors.length > 0 ? (
            <div
              className="small muted"
              title={pending.map((donor) => donor.name).join(", ")}
            >
              {pending.length === 0
                ? t("ce.pendingAllDone")
                : t("ce.pendingSummary", {
                    count: formatNumber(pending.length, locale),
                    names: pending.slice(0, 8).map((donor) => donor.name).join(", "),
                  })}
              {pending.length > 8
                ? ` ${t("ce.pendingMore", {
                    count: formatNumber(pending.length - 8, locale),
                  })}`
                : null}
            </div>
          ) : null}

          <div className="ce-head-actions">
            {(["all", "members", "guests"] as Scope[]).map((kind) => (
              <Link
                key={kind}
                className={`btn sm ${scope === kind ? "primary" : "ghost"}`}
                href={scopeHrefs[kind]}
              >
                {kind === "all"
                  ? t("ce.kindAll")
                  : kind === "members"
                    ? t("ce.kindMembers")
                    : t("ce.kindGuests")}{" "}
                · {formatNumber(scopeCounts[kind], locale)}
              </Link>
            ))}
          </div>

          <div className="ce-head-actions">
            {(["all", "done", "pending"] as Filter[]).map((kind) => (
              <Link
                key={kind}
                className={`btn sm ${filter === kind ? "primary" : "ghost"}`}
                href={filterHrefs[kind]}
              >
                {kind === "all"
                  ? t("ce.filterAll")
                  : kind === "done"
                    ? t("ce.filterDone")
                    : t("ce.filterPending")}{" "}
                · {formatNumber(counts[kind], locale)}
              </Link>
            ))}
          </div>
        </div>

        {donors.length === 0 ? (
          <div className="card-body">
            <p className="small muted" style={{ margin: 0 }}>
              {t("ce.noMembersSynced")}
            </p>
          </div>
        ) : visible.length === 0 ? (
          <div className="card-body">
            <p className="small muted" style={{ margin: 0 }}>
              {t("ce.filterEmpty")}
            </p>
          </div>
        ) : (
          <div className={`table-wrap ce-donations${hidden ? " is-hidden" : ""}`}>
            {hidden ? (
              <div className="ce-hidden-cover">
                <span className="small muted">{t("ce.hiddenNote")}</span>
              </div>
            ) : null}
            <table className="data">
              <thead>
                <tr>
                  <th>{t("common.player")}</th>
                  <th className="num">{t("players.colPower")}</th>
                  <th className="num">{t("ce.colAmount")}</th>
                  <th className="num">{t("ce.colStatus")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visible.map((donor) => (
                  <tr
                    key={donor.character_id}
                    className={donor.gold_done === 1 ? "row-ok" : undefined}
                  >
                    <td className="cell-title" data-label={t("common.player")}>
                      <CopyPlayerName name={donor.name} href={`/players/${donor.character_id}`} />{" "}
                      {donor.is_guest === 1 ? (
                        <span className="badge" title={t("ce.guestTag")}>
                          {donor.clan_name}
                        </span>
                      ) : null}
                    </td>
                    <td className="num mono" data-label={t("players.colPower")}>
                      {formatNumber(donor.power_score, locale)}
                    </td>
                    <td data-label={t("ce.colAmount")}>
                      <form action={saveCeDonationAction} className="ce-amount-form">
                        <AutoSave delay={500} />
                        <input type="hidden" name="serverId" value={serverId} />
                        <input type="hidden" name="clanId" value={clanId} />
                        <input type="hidden" name="week" value={weekStart} />
                        <input type="hidden" name="redirectTo" value={redirectTo} />
                        <input type="hidden" name="characterId" value={donor.character_id} />
                        <input type="hidden" name="name" value={donor.name} />
                        {/* valor salvo na key: o reset do React 19 não reaplica o defaultValue */}
                        <input
                          key={`${weekStart}-${donor.character_id}-${donor.gold_amount}`}
                          type="number"
                          name="gold"
                          min={0}
                          max={1_000_000_000}
                          step={1}
                          inputMode="numeric"
                          defaultValue={donor.gold_amount > 0 ? donor.gold_amount : ""}
                          placeholder={expected > 0 ? String(Math.round(expected)) : "0"}
                          aria-label={t("ce.amountAria", { name: donor.name })}
                          className="ce-amount-input"
                        />
                      </form>
                    </td>
                    <td className="num" data-label={t("ce.colStatus")}>
                      {donor.gold_done === 1 ? (
                        <span className="badge ok">{t("ce.filterDone")}</span>
                      ) : (
                        <span className="badge warn">{t("ce.filterPending")}</span>
                      )}
                    </td>
                    <td className="cell-action">
                      {donor.is_guest === 1 ? (
                        <form
                          action={removeCeGuestAction}
                          className="inline-form"
                          style={{ justifyContent: "flex-end" }}
                        >
                          <input type="hidden" name="serverId" value={serverId} />
                          <input type="hidden" name="clanId" value={clanId} />
                          <input type="hidden" name="week" value={weekStart} />
                          <input type="hidden" name="redirectTo" value={redirectTo} />
                          <input
                            type="hidden"
                            name="characterId"
                            value={donor.character_id}
                          />
                          <button
                            className="btn sm ghost"
                            type="submit"
                            title={t("ce.removeGuestHint")}
                          >
                            {t("ce.removeGuest")}
                          </button>
                        </form>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="card-body" style={{ borderTop: "1px solid var(--border-soft)" }}>
          {guestCandidates.length === 0 ? (
            <p className="small muted" style={{ margin: 0 }}>
              {t("ce.guestEmpty")}
            </p>
          ) : (
            <form action={addCeGuestAction} className="filters" style={{ margin: 0 }}>
              <input type="hidden" name="serverId" value={serverId} />
              <input type="hidden" name="clanId" value={clanId} />
              <input type="hidden" name="week" value={weekStart} />
              <input type="hidden" name="redirectTo" value={redirectTo} />
              <div className="field" style={{ flex: "1 1 240px" }}>
                <label htmlFor="ce-guest">{t("ce.guestLabel")}</label>
                <select id="ce-guest" name="characterId" defaultValue="" required>
                  <option value="" disabled>
                    {t("ce.guestPlaceholder")}
                  </option>
                  {guestGroups.map(([name, list]) => (
                    <optgroup key={name} label={name}>
                      {list.map((candidate) => (
                        <option key={candidate.id} value={candidate.id}>
                          {candidate.name} · {formatNumber(candidate.power_score, locale)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <button className="btn" type="submit">
                {t("ce.addGuestAction")}
              </button>
            </form>
          )}
          <p className="small muted" style={{ marginTop: 8 }}>
            {t("ce.guestHint", { clan: clanName })}
          </p>
        </div>
      </div>
    </section>
  );
}
