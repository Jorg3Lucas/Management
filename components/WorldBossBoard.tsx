"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  addWorldBossCustomMemberAction,
  deleteWorldBossCustomMemberAction,
  saveWorldBossAttendanceAction,
  saveWorldBossCustomAttendanceAction,
  searchWorldBossRankingAction,
} from "@/app/world-boss/actions";
import { useT } from "@/components/I18nProvider";
import { shortDay, shortWeekday } from "@/lib/ce-dates";
import { formatNumber, formatPower } from "@/lib/format";
import { INTL_LOCALE } from "@/lib/i18n/locales";

type Fight = {
  id: number;
  fought_on: string;
  fought_at: string;
  label: string | null;
};

type Member = {
  character_id: number;
  name: string;
  power_score: number;
  clan_id: number;
  clan_name: string;
};

type CustomMember = {
  id: number;
  name: string;
  character_id: number | null;
  server_label: string | null;
};

type RankingPlayer = {
  id: number;
  name: string;
  power_score: number;
  server_label: string;
};

type Selection = Record<number, Record<number, true>>;

type Props = {
  serverId: number;
  serverLabel: string;
  periodLabel: string;
  from: string;
  to: string;
  redirectTo: string;
  members: Member[];
  fights: Fight[];
  initial: Record<number, number[]>;
  customMembers: CustomMember[];
  initialCustom: Record<number, number[]>;
};

type ExportRow = { name: string; detail: string; attended: number; percent: number };

const IMAGE_FONT = '"Inter", "Segoe UI", system-ui, sans-serif';

/** Corta o texto com reticências para caber na largura dada. */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/**
 * Monta o PNG da lista de presença para publicar no Discord: só quem tem
 * presença, ordenado do maior para o menor percentual.
 */
function drawAttendanceImage(opts: {
  title: string;
  serverLabel: string;
  periodLabel: string;
  subtitle: string;
  labels: { player: string; detail: string; marks: string };
  rows: ExportRow[];
  foot: string;
}): HTMLCanvasElement {
  const scale = 2;
  const width = 1000;
  const pad = 48;
  const rowH = 46;
  const headerH = 260;
  const footerH = 78;
  const height = headerH + Math.max(opts.rows.length, 1) * rowH + footerH;

  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.scale(scale, scale);

  // Fundo e painel
  ctx.fillStyle = "#060811";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#0d1322";
  ctx.fillRect(16, 16, width - 32, height - 32);
  ctx.strokeStyle = "#26324e";
  ctx.lineWidth = 1;
  ctx.strokeRect(16.5, 16.5, width - 33, height - 33);

  ctx.textBaseline = "alphabetic";

  // Cabeçalho
  ctx.fillStyle = "#a99bff";
  ctx.font = `600 13px ${IMAGE_FONT}`;
  ctx.fillText(opts.title.toUpperCase(), pad, 76);

  ctx.fillStyle = "#eef2ff";
  ctx.font = `700 38px ${IMAGE_FONT}`;
  ctx.fillText(fitText(ctx, opts.serverLabel, width - pad * 2), pad, 124);

  ctx.fillStyle = "#c084fc";
  ctx.font = `600 19px ${IMAGE_FONT}`;
  ctx.fillText(fitText(ctx, opts.periodLabel, width - pad * 2), pad, 158);

  ctx.fillStyle = "#9aa6c5";
  ctx.font = `400 15px ${IMAGE_FONT}`;
  ctx.fillText(fitText(ctx, opts.subtitle, width - pad * 2), pad, 186);

  ctx.strokeStyle = "#26324e";
  ctx.beginPath();
  ctx.moveTo(pad, 208.5);
  ctx.lineTo(width - pad, 208.5);
  ctx.stroke();

  // Colunas
  const rankX = pad + 6;
  const nameX = pad + 52;
  const nameMax = 350;
  const detailX = pad + 420;
  const detailMax = 210;
  const marksX = width - pad - 120;
  const pctX = width - pad;

  ctx.fillStyle = "#6e7a9e";
  ctx.font = `600 12px ${IMAGE_FONT}`;
  ctx.fillText("#", rankX, 238);
  ctx.fillText(opts.labels.player.toUpperCase(), nameX, 238);
  ctx.fillText(opts.labels.detail.toUpperCase(), detailX, 238);
  ctx.textAlign = "right";
  ctx.fillText(opts.labels.marks.toUpperCase(), marksX, 238);
  ctx.fillText("%", pctX, 238);
  ctx.textAlign = "left";

  // Linhas
  const medals = ["#f5c453", "#cbd5e1", "#d99a6c"];
  opts.rows.forEach((row, index) => {
    const y = headerH + index * rowH;
    if (index % 2 === 1) {
      ctx.fillStyle = "rgba(255,255,255,0.03)";
      ctx.fillRect(pad - 12, y, width - (pad - 12) * 2, rowH - 4);
    }

    ctx.textAlign = "left";
    ctx.fillStyle = medals[index] ?? "#6e7a9e";
    ctx.font = `700 16px ${IMAGE_FONT}`;
    ctx.fillText(String(index + 1), rankX, y + 29);

    ctx.fillStyle = "#eef2ff";
    ctx.font = `600 17px ${IMAGE_FONT}`;
    ctx.fillText(fitText(ctx, row.name, nameMax), nameX, y + 29);

    ctx.fillStyle = "#9aa6c5";
    ctx.font = `400 14px ${IMAGE_FONT}`;
    ctx.fillText(fitText(ctx, row.detail, detailMax), detailX, y + 29);

    ctx.fillStyle = "#9aa6c5";
    ctx.font = `500 15px ${IMAGE_FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(String(row.attended), marksX, y + 29);

    ctx.fillStyle = medals[index] ?? "#a99bff";
    ctx.font = `700 18px ${IMAGE_FONT}`;
    ctx.fillText(`${row.percent}%`, pctX, y + 29);
  });

  // Rodapé
  const footY = headerH + Math.max(opts.rows.length, 1) * rowH + 30;
  ctx.textAlign = "left";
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

function selectionFrom(initial: Record<number, number[]>, fights: Fight[]): Selection {
  const selection: Selection = {};
  for (const fight of fights) {
    selection[fight.id] = {};
    for (const characterId of initial[fight.id] ?? []) {
      selection[fight.id][characterId] = true;
    }
  }
  return selection;
}

/** Remove ids que deixaram de existir sem trocar a referência quando nada muda. */
function prune(selection: Selection, fightIds: Set<number>, memberIds: Set<number>): Selection {
  let changed = false;
  const next: Selection = {};
  for (const [fightId, members] of Object.entries(selection)) {
    if (!fightIds.has(Number(fightId))) {
      changed = true;
      continue;
    }
    const kept: Record<number, true> = {};
    for (const [memberId, marked] of Object.entries(members)) {
      if (memberIds.has(Number(memberId))) kept[Number(memberId)] = marked;
      else changed = true;
    }
    next[Number(fightId)] = kept;
  }
  return changed ? next : selection;
}

function signature(selection: Selection, fights: Fight[]): string {
  return fights
    .map((fight) => {
      const ids = Object.keys(selection[fight.id] ?? {})
        .map(Number)
        .sort((a, b) => a - b)
        .join(",");
      return `${fight.id}:${ids}`;
    })
    .join("|");
}

export function WorldBossBoard({
  serverId,
  serverLabel,
  periodLabel,
  from,
  to,
  redirectTo,
  members,
  fights,
  initial,
  customMembers,
  initialCustom,
}: Props) {
  const { locale, t } = useT();
  const [selection, setSelection] = useState<Selection>(() => selectionFrom(initial, fights));
  const [customSelection, setCustomSelection] = useState<Selection>(() => selectionFrom(initialCustom, fights));
  const [query, setQuery] = useState("");
  const [clan, setClan] = useState("all");
  const [onlyAttended, setOnlyAttended] = useState(false);
  const [rankingQuery, setRankingQuery] = useState("");
  const [rankingResults, setRankingResults] = useState<RankingPlayer[]>([]);
  const [picked, setPicked] = useState<RankingPlayer | null>(null);
  const [searching, setSearching] = useState(false);

  const initialSignature = useMemo(() => signature(selectionFrom(initial, fights), fights), [initial, fights]);
  const currentSignature = useMemo(() => signature(selection, fights), [selection, fights]);
  const dirty = initialSignature !== currentSignature;

  const initialCustomSignature = useMemo(
    () => signature(selectionFrom(initialCustom, fights), fights),
    [initialCustom, fights],
  );
  const currentCustomSignature = useMemo(() => signature(customSelection, fights), [customSelection, fights]);
  const dirtyCustom = initialCustomSignature !== currentCustomSignature;

  const formRef = useRef<HTMLFormElement>(null);
  const customFormRef = useRef<HTMLFormElement>(null);
  // Botão com `formAction` não envia o próprio name/value no FormData, então o
  // id do membro vai por um campo oculto preenchido antes do submit.
  const removeMemberRef = useRef<HTMLInputElement>(null);
  const collator = useMemo(() => new Intl.Collator(INTL_LOCALE[locale], { sensitivity: "base" }), [locale]);

  // Salva sozinho pouco depois da última presença marcada.
  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => formRef.current?.requestSubmit(), 900);
    return () => window.clearTimeout(timer);
  }, [dirty, selection]);

  useEffect(() => {
    if (!dirtyCustom) return;
    const timer = window.setTimeout(() => customFormRef.current?.requestSubmit(), 900);
    return () => window.clearTimeout(timer);
  }, [dirtyCustom, customSelection]);

  // Depois de excluir um encontro ou membro, o estado local ainda guarda ids
  // que não existem mais; sem podar, o autosave reenviaria a seleção antiga.
  useEffect(() => {
    const fightIds = new Set(fights.map((fight) => fight.id));
    setSelection((previous) => prune(previous, fightIds, new Set(members.map((member) => member.character_id))));
    setCustomSelection((previous) => prune(previous, fightIds, new Set(customMembers.map((member) => member.id))));
  }, [fights, members, customMembers]);

  // O bloco custom não aceita nome solto: busca no ranking geral do jogo.
  useEffect(() => {
    const term = rankingQuery.trim();
    if (picked || term.length < 2) {
      setRankingResults([]);
      setSearching(false);
      return;
    }

    let active = true;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const rows = await searchWorldBossRankingAction(serverId, term);
        if (active) setRankingResults(rows);
      } catch {
        if (active) setRankingResults([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [rankingQuery, picked, serverId]);

  const marks = useMemo(
    () => fights.reduce((total, fight) => total + Object.keys(selection[fight.id] ?? {}).length, 0),
    [selection, fights],
  );
  const capacity = fights.length * members.length;

  const customMarks = useMemo(
    () => fights.reduce((total, fight) => total + Object.keys(customSelection[fight.id] ?? {}).length, 0),
    [customSelection, fights],
  );
  const customCapacity = fights.length * customMembers.length;

  const payload = useMemo(() => {
    const result: Record<number, number[]> = {};
    for (const fight of fights) {
      result[fight.id] = Object.keys(selection[fight.id] ?? {}).map(Number);
    }
    return result;
  }, [selection, fights]);

  const customPayload = useMemo(() => {
    const result: Record<number, number[]> = {};
    for (const fight of fights) {
      result[fight.id] = Object.keys(customSelection[fight.id] ?? {}).map(Number);
    }
    return result;
  }, [customSelection, fights]);

  // Encontros agrupados por dia: a tabela mostra o dia por cima e os horários abaixo.
  const dayGroups = useMemo(() => {
    const groups: { day: string; fights: Fight[] }[] = [];
    for (const fight of fights) {
      const last = groups[groups.length - 1];
      if (last && last.day === fight.fought_on) last.fights.push(fight);
      else groups.push({ day: fight.fought_on, fights: [fight] });
    }
    return groups;
  }, [fights]);

  const clanStats = useMemo(() => {
    const stats = new Map<number, { id: number; name: string; total: number; attended: number }>();
    for (const member of members) {
      const entry =
        stats.get(member.clan_id) ?? { id: member.clan_id, name: member.clan_name, total: 0, attended: 0 };
      entry.total += 1;
      if (fights.some((fight) => selection[fight.id]?.[member.character_id])) entry.attended += 1;
      stats.set(member.clan_id, entry);
    }
    return Array.from(stats.values()).sort((a, b) => collator.compare(a.name, b.name));
  }, [members, fights, selection, collator]);

  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase(INTL_LOCALE[locale]);
    return members.filter((member) => {
      if (clan !== "all" && String(member.clan_id) !== clan) return false;
      if (term && !member.name.toLocaleLowerCase(INTL_LOCALE[locale]).includes(term)) return false;
      if (onlyAttended && !fights.some((fight) => selection[fight.id]?.[member.character_id])) return false;
      return true;
    });
  }, [members, clan, query, onlyAttended, fights, selection, locale]);

  function toggle(fightId: number, characterId: number) {
    setSelection((previous) => {
      const next = { ...previous, [fightId]: { ...(previous[fightId] ?? {}) } };
      if (next[fightId][characterId]) delete next[fightId][characterId];
      else next[fightId][characterId] = true;
      return next;
    });
  }

  function toggleColumn(fightId: number) {
    const ids = visible.map((member) => member.character_id);
    const allMarked = ids.length > 0 && ids.every((id) => selection[fightId]?.[id]);
    setSelection((previous) => {
      const next = { ...previous, [fightId]: { ...(previous[fightId] ?? {}) } };
      for (const id of ids) {
        if (allMarked) delete next[fightId][id];
        else next[fightId][id] = true;
      }
      return next;
    });
  }

  function toggleCustom(fightId: number, customId: number) {
    setCustomSelection((previous) => {
      const next = { ...previous, [fightId]: { ...(previous[fightId] ?? {}) } };
      if (next[fightId][customId]) delete next[fightId][customId];
      else next[fightId][customId] = true;
      return next;
    });
  }

  // Imagem pronta para o Discord: só quem tem presença, do maior % para o menor.
  function exportImage() {
    const rows: ExportRow[] = [];
    for (const member of members) {
      const attended = fights.reduce(
        (total, fight) => total + (selection[fight.id]?.[member.character_id] ? 1 : 0),
        0,
      );
      if (attended === 0) continue;
      rows.push({
        name: member.name,
        detail: member.clan_name,
        attended,
        percent: Math.round((attended / fights.length) * 100),
      });
    }
    for (const member of customMembers) {
      const attended = fights.reduce(
        (total, fight) => total + (customSelection[fight.id]?.[member.id] ? 1 : 0),
        0,
      );
      if (attended === 0) continue;
      rows.push({
        name: member.name,
        detail: member.server_label ?? "",
        attended,
        percent: Math.round((attended / fights.length) * 100),
      });
    }

    if (rows.length === 0) {
      window.alert(t("bossBoard.exportEmpty"));
      return;
    }

    rows.sort(
      (a, b) =>
        b.percent - a.percent || b.attended - a.attended || collator.compare(a.name, b.name),
    );

    const generated = new Intl.DateTimeFormat(INTL_LOCALE[locale], { dateStyle: "short" }).format(
      new Date(),
    );
    const canvas = drawAttendanceImage({
      title: t("bossBoard.exportImageTitle"),
      serverLabel,
      periodLabel,
      subtitle: t("bossBoard.marks", {
        marks: formatNumber(marks, locale),
        capacity: formatNumber(capacity, locale),
      }),
      labels: { player: t("common.player"), detail: t("common.clan"), marks: t("bossBoard.colMarks") },
      rows,
      foot: `${t("bossBoard.exportFoot", {
        members: formatNumber(rows.length, locale),
        fights: formatNumber(fights.length, locale),
      })} · ${generated}`,
    });

    canvas.toBlob((blob) => {
      if (!blob) return;
      const slug = `${serverLabel}-${from}-${to}`
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `wb-attendance-${slug}.png`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    }, "image/png");
  }

  function toggleCustomColumn(fightId: number) {    const ids = customMembers.map((member) => member.id);
    const allMarked = ids.length > 0 && ids.every((id) => customSelection[fightId]?.[id]);
    setCustomSelection((previous) => {
      const next = { ...previous, [fightId]: { ...(previous[fightId] ?? {}) } };
      for (const id of ids) {
        if (allMarked) delete next[fightId][id];
        else next[fightId][id] = true;
      }
      return next;
    });
  }

  return (
    <>
      <form ref={formRef} action={saveWorldBossAttendanceAction}>
        <input type="hidden" name="serverId" value={serverId} />
        <input type="hidden" name="from" value={from} />
        <input type="hidden" name="to" value={to} />
        <input type="hidden" name="redirectTo" value={redirectTo} />
        <input type="hidden" name="attendance" value={JSON.stringify(payload)} />

        <section className="card">
          <div className="card-head">
            <div>
              <div className="card-title">{t("bossBoard.title")}</div>
              <div className="card-sub">{t("bossBoard.sub")}</div>
            </div>
            <div className="row">
              {dirty ? <span className="badge warn">{t("castleBoard.unsaved")}</span> : null}
              <button
                type="button"
                className="btn sm"
                onClick={exportImage}
                disabled={marks === 0}
                title={t("bossBoard.exportImageHint")}
              >
                {t("bossBoard.exportImage")}
              </button>
              <span className="badge gold">
                {t("bossBoard.marks", {
                  marks: formatNumber(marks, locale),
                  capacity: formatNumber(capacity, locale),
                })}
              </span>
            </div>
          </div>

          <div className="card-body" style={{ paddingTop: 0 }}>
            <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
              <button
                type="button"
                className={`btn sm${clan === "all" ? " primary" : " ghost"}`}
                onClick={() => setClan("all")}
              >
                {t("castleBoard.all", { count: formatNumber(members.length, locale) })}
              </button>
              {clanStats.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className={`btn sm${clan === String(entry.id) ? " primary" : " ghost"}`}
                  onClick={() => setClan(String(entry.id))}
                >
                  {entry.name} · {formatNumber(entry.attended, locale)}/{formatNumber(entry.total, locale)}
                </button>
              ))}
            </div>

            <div className="row" style={{ gap: 10, marginTop: 10 }}>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("castleBoard.searchPlaceholder")}
                aria-label={t("castleBoard.searchAria")}
                style={{ maxWidth: 240 }}
              />
              <label className="small" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <input
                  type="checkbox"
                  checked={onlyAttended}
                  onChange={(event) => setOnlyAttended(event.target.checked)}
                />
                {t("bossBoard.onlyAttended")}
              </label>
              <span className="small muted">
                {t("castleBoard.visible", {
                  visible: formatNumber(visible.length, locale),
                  total: formatNumber(members.length, locale),
                })}
              </span>
              <span className="row" style={{ gap: 6, marginLeft: "auto" }}>
                <button
                  type="button"
                  className="btn sm ghost"
                  onClick={() => setSelection(selectionFrom(initial, fights))}
                  disabled={!dirty}
                >
                  {t("castleBoard.undo")}
                </button>
                <button
                  type="button"
                  className="btn sm ghost"
                  onClick={() => setSelection(selectionFrom({}, fights))}
                  disabled={marks === 0}
                >
                  {t("castleBoard.clear")}
                </button>
              </span>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th rowSpan={2}>{t("common.player")}</th>
                  <th rowSpan={2}>{t("common.clan")}</th>
                  <th rowSpan={2} className="num">
                    {t("players.colPower")}
                  </th>
                  {dayGroups.map((group) => (
                    <th key={group.day} colSpan={group.fights.length} className="day-head">
                      {shortWeekday(group.day, locale)} · {shortDay(group.day, locale)}
                    </th>
                  ))}
                  <th rowSpan={2} className="num">
                    {t("bossBoard.colMarks")}
                  </th>
                  <th rowSpan={2} className="num">
                    %
                  </th>
                </tr>
                <tr>
                  {fights.map((fight) => {
                    const allMarked =
                      visible.length > 0 &&
                      visible.every((member) => selection[fight.id]?.[member.character_id]);
                    const attended = visible.reduce(
                      (total, member) => total + (selection[fight.id]?.[member.character_id] ? 1 : 0),
                      0,
                    );
                    return (
                      <th key={fight.id} className="time-head">
                        <div className="time-head-top">
                          <span>{fight.fought_at}</span>
                          <span className="small muted">
                            {formatNumber(attended, locale)}/{formatNumber(visible.length, locale)}
                          </span>
                        </div>
                        {fight.label ? <div className="time-head-label">{fight.label}</div> : null}
                        <label className="small muted time-head-all">
                          <input
                            type="checkbox"
                            checked={allMarked}
                            onChange={() => toggleColumn(fight.id)}
                            aria-label={t("bossBoard.markAllAria", {
                              date: shortDay(fight.fought_on, locale),
                              time: fight.fought_at,
                            })}
                          />
                          {t("bossBoard.all")}
                        </label>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={5 + fights.length}>
                      <span className="small muted">{t("castleBoard.noMember")}</span>
                    </td>
                  </tr>
                ) : (
                  visible.map((member) => {
                    const attended = fights.reduce(
                      (total, fight) => total + (selection[fight.id]?.[member.character_id] ? 1 : 0),
                      0,
                    );
                    const percent = fights.length > 0 ? Math.round((attended / fights.length) * 100) : 0;
                    return (
                      <tr key={member.character_id}>
                        <td>
                          <Link className="player-name" href={`/players/${member.character_id}`}>
                            {member.name}
                          </Link>
                        </td>
                        <td className="small muted">{member.clan_name}</td>
                        <td className="num">{formatPower(member.power_score, locale)}</td>
                        {fights.map((fight) => (
                          <td key={fight.id} style={{ textAlign: "center" }}>
                            <input
                              type="checkbox"
                              checked={Boolean(selection[fight.id]?.[member.character_id])}
                              onChange={() => toggle(fight.id, member.character_id)}
                              aria-label={t("bossBoard.memberAria", {
                                name: member.name,
                                date: shortDay(fight.fought_on, locale),
                                time: fight.fought_at,
                              })}
                            />
                          </td>
                        ))}
                        <td className="num">{formatNumber(attended, locale)}</td>
                        <td className="num">{percent}%</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </form>

      <section className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">{t("bossCustom.title")}</div>
            <div className="card-sub">{t("bossCustom.sub")}</div>
          </div>
          <div className="row">
            {dirtyCustom ? <span className="badge warn">{t("castleBoard.unsaved")}</span> : null}
            <span className="badge gold">
              {t("bossCustom.badge", {
                marks: formatNumber(customMarks, locale),
                capacity: formatNumber(customCapacity, locale),
              })}
            </span>
          </div>
        </div>

        <div className="card-body" style={{ paddingTop: 0 }}>
          <form action={addWorldBossCustomMemberAction} className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <input type="hidden" name="serverId" value={serverId} />
            <input type="hidden" name="redirectTo" value={redirectTo} />
            <input type="hidden" name="characterId" value={picked?.id ?? ""} />
            <input
              type="search"
              value={rankingQuery}
              onChange={(event) => {
                setPicked(null);
                setRankingQuery(event.target.value);
              }}
              autoComplete="off"
              placeholder={t("bossCustom.placeholder")}
              aria-label={t("bossCustom.placeholder")}
              style={{ maxWidth: 280 }}
            />
            {picked ? <span className="badge">{picked.server_label}</span> : null}
            <button className="btn sm primary" type="submit" disabled={!picked}>
              {t("bossCustom.add")}
            </button>
            <span className="small muted">
              {picked
                ? formatPower(picked.power_score, locale)
                : searching
                  ? t("bossCustom.searching")
                  : rankingQuery.trim().length >= 2 && rankingResults.length === 0
                    ? t("bossCustom.noResults")
                    : t("bossCustom.searchHint")}
            </span>
          </form>

          {!picked && rankingResults.length > 0 ? (
            <div className="row" style={{ gap: 6, flexWrap: "wrap", marginTop: 10 }}>
              {rankingResults.map((player) => (
                <button
                  key={player.id}
                  type="button"
                  className="btn sm ghost"
                  onClick={() => {
                    setPicked(player);
                    setRankingQuery(player.name);
                    setRankingResults([]);
                  }}
                >
                  {player.name} · {player.server_label} · {formatPower(player.power_score, locale)}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {customMembers.length === 0 ? (
          <div className="card-body tight">
            <span className="small muted">{t("bossCustom.empty")}</span>
          </div>
        ) : (
          <form ref={customFormRef} action={saveWorldBossCustomAttendanceAction}>
            <input type="hidden" name="serverId" value={serverId} />
            <input type="hidden" name="from" value={from} />
            <input type="hidden" name="to" value={to} />
            <input type="hidden" name="redirectTo" value={redirectTo} />
            <input type="hidden" name="customAttendance" value={JSON.stringify(customPayload)} />
            <input type="hidden" name="customId" ref={removeMemberRef} defaultValue="" />

            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th rowSpan={2}>{t("common.player")}</th>
                    {dayGroups.map((group) => (
                      <th key={group.day} colSpan={group.fights.length} className="day-head">
                        {shortWeekday(group.day, locale)} · {shortDay(group.day, locale)}
                      </th>
                    ))}
                    <th rowSpan={2} className="num">
                      {t("bossBoard.colMarks")}
                    </th>
                    <th rowSpan={2} className="num">
                      %
                    </th>
                    <th rowSpan={2} aria-label={t("bossCustom.removeColumn")} />
                  </tr>
                  <tr>
                    {fights.map((fight) => {
                      const allMarked =
                        customMembers.length > 0 &&
                        customMembers.every((member) => customSelection[fight.id]?.[member.id]);
                      const attended = customMembers.reduce(
                        (total, member) => total + (customSelection[fight.id]?.[member.id] ? 1 : 0),
                        0,
                      );
                      return (
                        <th key={fight.id} className="time-head">
                          <div className="time-head-top">
                            <span>{fight.fought_at}</span>
                            <span className="small muted">
                              {formatNumber(attended, locale)}/{formatNumber(customMembers.length, locale)}
                            </span>
                          </div>
                          {fight.label ? <div className="time-head-label">{fight.label}</div> : null}
                          <label className="small muted time-head-all">
                            <input
                              type="checkbox"
                              checked={allMarked}
                              onChange={() => toggleCustomColumn(fight.id)}
                              aria-label={t("bossBoard.markAllAria", {
                                date: shortDay(fight.fought_on, locale),
                                time: fight.fought_at,
                              })}
                            />
                            {t("bossBoard.all")}
                          </label>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {customMembers.map((member) => {
                    const attended = fights.reduce(
                      (total, fight) => total + (customSelection[fight.id]?.[member.id] ? 1 : 0),
                      0,
                    );
                    const percent = fights.length > 0 ? Math.round((attended / fights.length) * 100) : 0;
                    return (
                      <tr key={member.id}>
                        <td>
                          {member.name}
                          {member.server_label ? (
                            <span className="small muted" style={{ marginLeft: 6 }}>
                              {member.server_label}
                            </span>
                          ) : null}
                        </td>
                        {fights.map((fight) => (
                          <td key={fight.id} style={{ textAlign: "center" }}>
                            <input
                              type="checkbox"
                              checked={Boolean(customSelection[fight.id]?.[member.id])}
                              onChange={() => toggleCustom(fight.id, member.id)}
                              aria-label={t("bossBoard.memberAria", {
                                name: member.name,
                                date: shortDay(fight.fought_on, locale),
                                time: fight.fought_at,
                              })}
                            />
                          </td>
                        ))}
                        <td className="num">{formatNumber(attended, locale)}</td>
                        <td className="num">{percent}%</td>
                        <td style={{ textAlign: "center" }}>
                          <button
                            type="submit"
                            formAction={deleteWorldBossCustomMemberAction}
                            className="week-fight-del-btn"
                            aria-label={t("bossCustom.removeAria", { name: member.name })}
                            title={t("bossCustom.removeAria", { name: member.name })}
                            onClick={(event) => {
                              if (!window.confirm(t("bossCustom.removeConfirm", { name: member.name }))) {
                                event.preventDefault();
                                return;
                              }
                              if (removeMemberRef.current) {
                                removeMemberRef.current.value = String(member.id);
                              }
                            }}
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </form>
        )}
      </section>
    </>
  );
}
