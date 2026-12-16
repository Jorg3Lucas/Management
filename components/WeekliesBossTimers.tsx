"use client";

import { useEffect, useMemo, useState } from "react";
import type { WeekliesBossSpawn } from "@/lib/weeklies/catalog";

type Props = {
  rows: WeekliesBossSpawn[];
  checked: Set<string>;
  pending: Set<string>;
  onToggle: (key: string, value: boolean) => Promise<void> | void;
};

const SA_OFFSET_MS = -3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const LIVE_WINDOW_MS = 5 * 60 * 1000;
const UPCOMING_HORIZON_MS = 12 * 60 * 60 * 1000;
const FAVORITES_KEY = "mir4-weeklies-boss-favorites";

function parseTime(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function saDayStart(shiftedNow: number): number {
  const date = new Date(shiftedNow);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

type NextSpawn = {
  liveTime: string | null;
  nextTime: string | null;
  nextAt: number | null;
};

function computeNext(times: string[], nowMs: number): NextSpawn {
  const shiftedNow = nowMs + SA_OFFSET_MS;
  const dayStart = saDayStart(shiftedNow);
  let liveTime: string | null = null;
  let nextTime: string | null = null;
  let nextAt: number | null = null;

  for (const time of times) {
    const minutes = parseTime(time);
    if (minutes === null) continue;
    const spawnAt = dayStart + minutes * 60_000;

    if (shiftedNow >= spawnAt && shiftedNow < spawnAt + LIVE_WINDOW_MS) {
      liveTime = time;
    }

    let candidate = spawnAt;
    if (candidate <= shiftedNow) candidate += DAY_MS;
    if (nextAt === null || candidate < nextAt) {
      nextAt = candidate;
      nextTime = time;
    }
  }

  return { liveTime, nextTime, nextAt };
}

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, "0")}m`;
  if (minutes > 0) return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
  return `${seconds}s`;
}

function formatClock(nowMs: number): string {
  const date = new Date(nowMs + SA_OFFSET_MS);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

type EnrichedBoss = WeekliesBossSpawn & {
  isDead: boolean;
  liveTime: string | null;
  nextTime: string | null;
  nextAt: number | null;
};

export function WeekliesBossTimers({ rows, checked, pending, onToggle }: Props) {
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [layer, setLayer] = useState("all");
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [showDead, setShowDead] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setNowMs(Date.now());
    const interval = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(FAVORITES_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setFavorites(new Set(parsed.filter((value): value is string => typeof value === "string")));
      }
    } catch {
      // Ignore unavailable storage or malformed data.
    }
  }, []);

  function toggleFavorite(id: string) {
    setFavorites((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        window.localStorage.setItem(FAVORITES_KEY, JSON.stringify([...next]));
      } catch {
        // Storage can be unavailable in private mode; favorites still work for this visit.
      }
      return next;
    });
  }

  const layers = useMemo(
    () =>
      Array.from(new Set(rows.map((row) => row.layer).filter((value): value is number => value !== null))).sort(
        (a, b) => a - b,
      ),
    [rows],
  );

  const deadCount = useMemo(
    () => rows.filter((row) => checked.has(row.checkKey)).length,
    [rows, checked],
  );
  const aliveCount = rows.length - deadCount;

  const enriched = useMemo<EnrichedBoss[]>(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const list: EnrichedBoss[] = [];

    for (const row of rows) {
      const isDead = checked.has(row.checkKey);
      if (!showDead && isDead) continue;
      if (layer !== "all" && String(row.layer ?? "") !== layer) continue;
      if (selectedOnly && !favorites.has(row.id)) continue;
      if (normalizedQuery) {
        const haystack = [row.title, row.map, row.zoneLabel].join(" ").toLowerCase();
        if (!haystack.includes(normalizedQuery)) continue;
      }

      const next = nowMs === null ? { liveTime: null, nextTime: null, nextAt: null } : computeNext(row.times, nowMs);
      list.push({ ...row, isDead, ...next });
    }

    list.sort((a, b) => {
      if (a.isDead !== b.isDead) return a.isDead ? 1 : -1;
      const aLive = a.liveTime ? 0 : 1;
      const bLive = b.liveTime ? 0 : 1;
      return aLive - bLive || (a.nextAt ?? Infinity) - (b.nextAt ?? Infinity) || a.title.localeCompare(b.title);
    });

    return list;
  }, [rows, checked, showDead, layer, selectedOnly, favorites, query, nowMs]);

  const upcoming = useMemo(() => {
    if (nowMs === null) return [];
    const shiftedNow = nowMs + SA_OFFSET_MS;
    const dayStart = saDayStart(shiftedNow);
    const groups = new Map<number, { time: string; spawnAt: number; bosses: EnrichedBoss[] }>();

    for (const boss of enriched) {
      if (boss.isDead) continue;
      for (const time of boss.times) {
        const minutes = parseTime(time);
        if (minutes === null) continue;
        const spawnAt = dayStart + minutes * 60_000;
        if (spawnAt <= shiftedNow || spawnAt - shiftedNow > UPCOMING_HORIZON_MS) continue;
        const existing = groups.get(spawnAt);
        if (existing) existing.bosses.push(boss);
        else groups.set(spawnAt, { time, spawnAt, bosses: [boss] });
      }
    }

    return [...groups.values()]
      .sort((a, b) => a.spawnAt - b.spawnAt)
      .slice(0, 10)
      .map((group) => ({
        ...group,
        diffMs: group.spawnAt - shiftedNow,
        bosses: [...group.bosses].sort((a, b) => a.title.localeCompare(b.title)),
      }));
  }, [enriched, nowMs]);

  const hasActiveFilters = query.trim() !== "" || layer !== "all" || selectedOnly;
  const allDead = rows.length > 0 && deadCount === rows.length && !showDead;

  function clearFilters() {
    setQuery("");
    setLayer("all");
    setSelectedOnly(false);
  }

  return (
    <section className="card weeklies-timers" aria-labelledby="weeklies-timers-title">
      <div className="weeklies-timers-head">
        <div className="weeklies-timers-heading">
          <div className="weeklies-kicker">Boss spawn notifier</div>
          <h2 className="card-title" id="weeklies-timers-title">
            Weekly Spawns
          </h2>
          <p className="card-sub">
            Spawn times for the Weekly Mission Bosses of Kent in SA server time (UTC-3). Use{" "}
            <strong>Mark dead</strong> when you kill a boss: it is checked in the Checklist and hidden here until the
            next weekly reset.
          </p>
        </div>
        <div className="weeklies-timers-clock" aria-live="off">
          <span className="weeklies-clock-label">SA server time · UTC-3</span>
          <span className="weeklies-clock-time">{nowMs === null ? "--:--:--" : formatClock(nowMs)}</span>
        </div>
      </div>

      <div className="weeklies-timers-body">
        <div className="weeklies-timer-toolbar">
          <div className="weeklies-timer-search">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search boss, map or layer/world…"
              aria-label="Search bosses"
            />
            {query ? (
              <button type="button" className="weeklies-timer-clear" onClick={() => setQuery("")} aria-label="Clear search">
                ✕
              </button>
            ) : null}
          </div>

          <select
            className="weeklies-timer-select"
            value={layer}
            onChange={(event) => setLayer(event.target.value)}
            aria-label="Filter by layer"
          >
            <option value="all">All layers</option>
            {layers.map((option) => (
              <option key={option} value={String(option)}>
                Layer {option}
              </option>
            ))}
          </select>

          <button
            type="button"
            className={`weeklies-timer-chip${selectedOnly ? " active" : ""}`}
            aria-pressed={selectedOnly}
            onClick={() => setSelectedOnly((value) => !value)}
          >
            ★ Favorites only
          </button>

          <button
            type="button"
            className={`weeklies-timer-chip${showDead ? " active" : ""}`}
            aria-pressed={showDead}
            onClick={() => setShowDead((value) => !value)}
          >
            ☠ Show dead ({deadCount})
          </button>

          {hasActiveFilters ? (
            <button type="button" className="weeklies-timer-reset" onClick={clearFilters}>
              Clear filters
            </button>
          ) : null}
        </div>

        <div className="weeklies-timer-stats">
          <span className="weeklies-timer-stat alive">
            <strong>{aliveCount}</strong> alive
          </span>
          <span className="weeklies-timer-stat dead">
            <strong>{deadCount}</strong> dead
          </span>
          <span className="weeklies-timer-stat total">
            <strong>{rows.length}</strong> total
          </span>
          <span className="weeklies-timer-meta">Showing {enriched.length} bosses</span>
          {favorites.size > 0 ? (
            <span className="weeklies-timer-meta">
              {favorites.size} favorite{favorites.size === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>

        {!allDead && enriched.some((boss) => !boss.isDead) ? (
          <div className="weeklies-upcoming">
            <div className="weeklies-upcoming-head">
              <span className="weeklies-upcoming-title">Upcoming spawns · next 12 hours</span>
              <span className="weeklies-timer-meta">SA time (UTC-3)</span>
            </div>
            {nowMs === null ? (
              <div className="weeklies-timers-empty">Loading spawn times…</div>
            ) : upcoming.length === 0 ? (
              <div className="weeklies-timers-empty">No upcoming spawns match these filters in the next 12 hours.</div>
            ) : (
              <div className="weeklies-upcoming-list">
                {upcoming.map((group) => (
                  <div key={group.spawnAt} className="weeklies-upcoming-row">
                    <div className="weeklies-upcoming-time">{group.time}</div>
                    <div className="weeklies-upcoming-main">
                      <div className="weeklies-upcoming-count">
                        in {formatCountdown(group.diffMs)} · {group.bosses.length} boss{group.bosses.length === 1 ? "" : "es"}
                      </div>
                      <div className="weeklies-upcoming-bosses">
                        {group.bosses.map((boss) => (
                          <span
                            key={boss.id}
                            className={`weeklies-upcoming-boss${favorites.has(boss.id) ? " fav" : ""}`}
                          >
                            {boss.title}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {enriched.length === 0 ? (
          <div className="weeklies-timers-empty">
            {allDead ? (
              <>
                All bosses are marked dead. They return at the next weekly reset.{" "}
                <button type="button" className="weeklies-timer-reset inline" onClick={() => setShowDead(true)}>
                  Show dead bosses
                </button>
              </>
            ) : (
              <>
                No bosses match these filters.{" "}
                <button type="button" className="weeklies-timer-reset inline" onClick={clearFilters}>
                  Clear filters
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="weeklies-timer-list">
            {enriched.map((boss) => {
              const isFavorite = favorites.has(boss.id);
              const isLive = !boss.isDead && Boolean(boss.liveTime);
              const isPending = pending.has(boss.checkKey);
              const countdown =
                nowMs !== null && boss.nextAt !== null && !boss.isDead
                  ? formatCountdown(boss.nextAt - (nowMs + SA_OFFSET_MS))
                  : null;
              return (
                <div
                  key={boss.id}
                  className={`weeklies-timer-row${isFavorite ? " fav" : ""}${isLive ? " live" : ""}${
                    boss.isDead ? " dead" : ""
                  }`}
                >
                  <div className="weeklies-timer-main">
                    <div className="weeklies-timer-title-line">
                      <button
                        type="button"
                        className={`weeklies-timer-star${isFavorite ? " active" : ""}`}
                        aria-pressed={isFavorite}
                        aria-label={
                          isFavorite ? `Remove ${boss.title} from favorites` : `Add ${boss.title} to favorites`
                        }
                        title={isFavorite ? "Remove from favorites" : "Add to favorites"}
                        onClick={() => toggleFavorite(boss.id)}
                      >
                        {isFavorite ? "★" : "☆"}
                      </button>
                      <span className="weeklies-row-title">{boss.title}</span>
                      <span className="weeklies-zone-badge">{boss.zoneLabel}</span>
                      {isLive ? <span className="badge ok weeklies-today-badge">live now</span> : null}
                      {boss.isDead ? <span className="badge weeklies-dead-badge">dead</span> : null}
                    </div>
                    <div className="weeklies-timer-map">{boss.map}</div>
                    <div className="weeklies-times">
                      {boss.times.map((time) => {
                        const isLiveTime = !boss.isDead && boss.liveTime === time;
                        const isNextTime = !boss.isDead && !isLiveTime && boss.nextTime === time;
                        return (
                          <span
                            key={time}
                            className={`weeklies-time${isLiveTime ? " live" : ""}${isNextTime ? " next" : ""}`}
                          >
                            {time}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <div className="weeklies-timer-side">
                    <div className="weeklies-timer-when">
                      {boss.isDead ? (
                        <span className="weeklies-timer-countdown">killed this week</span>
                      ) : nowMs === null ? (
                        <span className="weeklies-timer-countdown">loading…</span>
                      ) : isLive ? (
                        <>
                          <span className="weeklies-timer-next">{boss.liveTime}</span>
                          <span className="weeklies-timer-countdown">spawning now</span>
                        </>
                      ) : boss.nextTime ? (
                        <>
                          <span className="weeklies-timer-next">next {boss.nextTime}</span>
                          <span className="weeklies-timer-countdown">in {countdown}</span>
                        </>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      className={`weeklies-kill-btn${boss.isDead ? " alive" : ""}`}
                      disabled={isPending}
                      onClick={() => void onToggle(boss.checkKey, !boss.isDead)}
                    >
                      {isPending ? "Saving…" : boss.isDead ? "↺ Mark alive" : "☠ Mark dead"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
