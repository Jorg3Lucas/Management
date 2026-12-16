"use client";

import { useEffect, useMemo, useState } from "react";

export type WeekliesTimerBoss = {
  id: string;
  title: string;
  sub?: string;
  tags?: string[];
  times: string[];
};

type Props = {
  rows: WeekliesTimerBoss[];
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

function tagsOf(row: WeekliesTimerBoss): { world?: string; tier?: string; region?: string } {
  const tags = row.tags ?? [];
  const tier = tags.find((tag) => /^T\d+$/.test(tag));
  const region = tags.find((tag) => tag !== tags[0] && tag !== tier);
  return { world: tags[0], tier, region };
}

type EnrichedBoss = WeekliesTimerBoss & {
  region?: string;
  tier?: string;
  liveTime: string | null;
  nextTime: string | null;
  nextAt: number | null;
};

export function WeekliesBossTimers({ rows }: Props) {
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("all");
  const [tier, setTier] = useState("all");
  const [sort, setSort] = useState<"next" | "zone">("next");
  const [selectedOnly, setSelectedOnly] = useState(false);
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

  const regions = useMemo(
    () =>
      Array.from(
        new Set(rows.map((row) => tagsOf(row).region).filter((value): value is string => Boolean(value))),
      ).sort((a, b) => a.localeCompare(b)),
    [rows],
  );

  const tiers = useMemo(
    () =>
      Array.from(
        new Set(rows.map((row) => tagsOf(row).tier).filter((value): value is string => Boolean(value))),
      ).sort(),
    [rows],
  );

  const enriched = useMemo<EnrichedBoss[]>(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const list: EnrichedBoss[] = [];

    for (const row of rows) {
      const { tier: rowTier, region: rowRegion } = tagsOf(row);
      if (region !== "all" && rowRegion !== region) continue;
      if (tier !== "all" && rowTier !== tier) continue;
      if (selectedOnly && !favorites.has(row.id)) continue;
      if (normalizedQuery) {
        const haystack = [row.title, row.sub ?? "", ...(row.tags ?? [])].join(" ").toLowerCase();
        if (!haystack.includes(normalizedQuery)) continue;
      }

      const next = nowMs === null ? { liveTime: null, nextTime: null, nextAt: null } : computeNext(row.times, nowMs);
      list.push({ ...row, region: rowRegion, tier: rowTier, ...next });
    }

    if (sort === "zone") {
      list.sort(
        (a, b) =>
          (a.region ?? "ZZZ").localeCompare(b.region ?? "ZZZ") ||
          (a.nextAt ?? Infinity) - (b.nextAt ?? Infinity) ||
          a.title.localeCompare(b.title),
      );
    } else {
      list.sort((a, b) => {
        const aLive = a.liveTime ? 0 : 1;
        const bLive = b.liveTime ? 0 : 1;
        return aLive - bLive || (a.nextAt ?? Infinity) - (b.nextAt ?? Infinity) || a.title.localeCompare(b.title);
      });
    }

    return list;
  }, [rows, query, region, tier, selectedOnly, favorites, sort, nowMs]);

  const upcoming = useMemo(() => {
    if (nowMs === null) return [];
    const shiftedNow = nowMs + SA_OFFSET_MS;
    const dayStart = saDayStart(shiftedNow);
    const groups = new Map<number, { time: string; spawnAt: number; bosses: EnrichedBoss[] }>();

    for (const boss of enriched) {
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

  const hasActiveFilters = query.trim() !== "" || region !== "all" || tier !== "all" || selectedOnly;
  const total = rows.length;

  function clearFilters() {
    setQuery("");
    setRegion("all");
    setTier("all");
    setSelectedOnly(false);
  }

  const zones: { region: string; bosses: EnrichedBoss[] }[] = [];
  if (sort === "zone") {
    for (const boss of enriched) {
      const key = boss.region ?? "Other";
      const last = zones[zones.length - 1];
      if (last && last.region === key) last.bosses.push(boss);
      else zones.push({ region: key, bosses: [boss] });
    }
  } else {
    zones.push({ region: "", bosses: enriched });
  }

  return (
    <section className="card weeklies-timers" aria-labelledby="weeklies-timers-title">
      <div className="weeklies-timers-head">
        <div className="weeklies-timers-heading">
          <div className="weeklies-kicker">Boss spawn notifier</div>
          <h2 className="card-title" id="weeklies-timers-title">
            Boss Spawn Timers
          </h2>
          <p className="card-sub">
            Live countdown to the next spawn of every Weekly Mission Boss of Kent, in SA server time (UTC-3).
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
              placeholder="Search boss, map, region, world…"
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
            value={region}
            onChange={(event) => setRegion(event.target.value)}
            aria-label="Filter by region"
          >
            <option value="all">All regions</option>
            {regions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>

          <select
            className="weeklies-timer-select"
            value={tier}
            onChange={(event) => setTier(event.target.value)}
            aria-label="Filter by tier"
          >
            <option value="all">All tiers</option>
            {tiers.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>

          <div className="weeklies-timer-segments" role="group" aria-label="Sort bosses">
            <button
              type="button"
              className={`weeklies-timer-segment${sort === "next" ? " active" : ""}`}
              aria-pressed={sort === "next"}
              onClick={() => setSort("next")}
            >
              Next spawn
            </button>
            <button
              type="button"
              className={`weeklies-timer-segment${sort === "zone" ? " active" : ""}`}
              aria-pressed={sort === "zone"}
              onClick={() => setSort("zone")}
            >
              By zone
            </button>
          </div>

          <button
            type="button"
            className={`weeklies-timer-chip${selectedOnly ? " active" : ""}`}
            aria-pressed={selectedOnly}
            onClick={() => setSelectedOnly((value) => !value)}
          >
            ★ Favorites only
          </button>

          {hasActiveFilters ? (
            <button type="button" className="weeklies-timer-reset" onClick={clearFilters}>
              Clear filters
            </button>
          ) : null}
        </div>

        <div className="weeklies-timer-meta">
          Showing {enriched.length} of {total} bosses
          {favorites.size > 0 ? ` · ${favorites.size} favorite${favorites.size === 1 ? "" : "s"}` : ""}
        </div>

        {enriched.length > 0 && sort !== "zone" ? (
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
            No bosses match these filters.{" "}
            <button type="button" className="weeklies-timer-reset inline" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        ) : (
          <div className="weeklies-timer-list">
            {zones.map((zone, zoneIndex) => (
              <div key={`${zone.region || "all"}-${zoneIndex}`} className="weeklies-timer-zone">
                {zone.region ? <div className="weeklies-group-title">{zone.region}</div> : null}
                <div className="weeklies-timer-zone-rows">
                  {zone.bosses.map((boss) => {
                    const isFavorite = favorites.has(boss.id);
                    const isLive = Boolean(boss.liveTime);
                    const countdown =
                      nowMs !== null && boss.nextAt !== null
                        ? formatCountdown(boss.nextAt - (nowMs + SA_OFFSET_MS))
                        : null;
                    return (
                      <div
                        key={boss.id}
                        className={`weeklies-timer-row${isFavorite ? " fav" : ""}${isLive ? " live" : ""}`}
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
                            {isLive ? <span className="badge ok weeklies-today-badge">live now</span> : null}
                          </div>
                          {boss.sub ? <div className="weeklies-row-sub">{boss.sub}</div> : null}
                          {boss.tags && boss.tags.length > 0 ? (
                            <div className="weeklies-tags">
                              {boss.tags.map((tag) => (
                                <span key={tag} className="weeklies-tag">
                                  {tag}
                                </span>
                              ))}
                            </div>
                          ) : null}
                          <div className="weeklies-times">
                            {boss.times.map((time) => {
                              const isLiveTime = boss.liveTime === time;
                              const isNextTime = !isLiveTime && boss.nextTime === time;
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
                        <div className="weeklies-timer-when">
                          {nowMs === null ? (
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
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
