"use client";

import { useMemo, useState } from "react";
import type { WeekliesSection } from "@/lib/weeklies/catalog";
import { toggleWeekliesAction } from "@/app/weeklies/actions";

type Props = {
  tabId: number;
  sections: WeekliesSection[];
  initialChecked: string[];
  todayWeekday: number;
};

function sectionKeys(section: WeekliesSection): string[] {
  const keys: string[] = [];
  for (const group of section.groups) {
    for (const row of group.rows) {
      for (const item of row.checks) keys.push(item.key);
    }
  }
  return keys;
}

export function WeekliesChecklist({ tabId, sections, initialChecked, todayWeekday }: Props) {
  const [checked, setChecked] = useState<Set<string>>(() => new Set(initialChecked));
  const [pending, setPending] = useState<Set<string>>(() => new Set());

  const sectionStats = useMemo(
    () =>
      sections.map((section) => {
        const keys = sectionKeys(section);
        const done = keys.filter((key) => checked.has(key)).length;
        return { id: section.id, done, total: keys.length };
      }),
    [sections, checked],
  );

  const totalDone = sectionStats.reduce((sum, stat) => sum + stat.done, 0);
  const totalItems = sectionStats.reduce((sum, stat) => sum + stat.total, 0);
  const overallPercent = totalItems === 0 ? 0 : Math.round((totalDone / totalItems) * 100);

  async function toggle(key: string, nextValue: boolean) {
    if (pending.has(key)) return;
    setChecked((previous) => {
      const next = new Set(previous);
      if (nextValue) next.add(key);
      else next.delete(key);
      return next;
    });
    setPending((previous) => new Set(previous).add(key));
    try {
      const result = await toggleWeekliesAction(tabId, key, nextValue);
      if (!result.ok) {
        // Sessão expirada: volta ao login.
        window.location.href = "/weeklies/login";
      }
    } catch {
      setChecked((previous) => {
        const next = new Set(previous);
        if (nextValue) next.delete(key);
        else next.add(key);
        return next;
      });
    } finally {
      setPending((previous) => {
        const next = new Set(previous);
        next.delete(key);
        return next;
      });
    }
  }

  return (
    <div className="weeklies-board">
      <div className="weeklies-overview card">
        <div className="weeklies-overview-head">
          <div>
            <div className="card-title">Progresso de hoje</div>
            <div className="card-sub">
              {totalDone} de {totalItems} marcações concluídas ({overallPercent}%)
            </div>
          </div>
          <div className="weeklies-overview-badge">{overallPercent}%</div>
        </div>
        <div className="weeklies-overview-bar">
          <span style={{ width: `${overallPercent}%` }} />
        </div>
        <div className="weeklies-section-links">
          {sections.map((section) => {
            const stat = sectionStats.find((item) => item.id === section.id);
            return (
              <a key={section.id} href={`#weeklies-${section.id}`} className="weeklies-section-link">
                <span>{section.title}</span>
                <span className="weeklies-section-count">
                  {stat?.done ?? 0}/{stat?.total ?? 0}
                </span>
              </a>
            );
          })}
        </div>
      </div>

      {sections.map((section) => {
        const stat = sectionStats.find((item) => item.id === section.id);
        const percent = stat && stat.total > 0 ? Math.round((stat.done / stat.total) * 100) : 0;
        return (
          <section key={section.id} id={`weeklies-${section.id}`} className="card weeklies-section">
            <div className="card-head weeklies-section-head">
              <div>
                <div className="card-title">{section.title}</div>
                {section.subtitle ? <div className="card-sub">{section.subtitle}</div> : null}
              </div>
              <span className={`badge ${percent === 100 ? "ok" : ""}`}>
                {stat?.done ?? 0}/{stat?.total ?? 0}
              </span>
            </div>
            <div className="card-body weeklies-section-body">
              {section.groups.map((group) => (
                <div key={group.id} className="weeklies-group">
                  <div className="weeklies-group-head">
                    <span className="weeklies-group-title">{group.title}</span>
                    {group.note ? <span className="weeklies-group-note">{group.note}</span> : null}
                  </div>
                  <div className="weeklies-rows">
                    {group.rows.map((row) => {
                      const isToday = row.weekday === todayWeekday;
                      return (
                        <div key={row.id} className={`weeklies-row${isToday ? " today" : ""}`}>
                          <div className="weeklies-row-main">
                            <div className="weeklies-row-title">
                              {row.title}
                              {isToday ? <span className="badge ok weeklies-today-badge">hoje</span> : null}
                            </div>
                            {row.sub ? <div className="weeklies-row-sub">{row.sub}</div> : null}
                            {row.tags && row.tags.length > 0 ? (
                              <div className="weeklies-tags">
                                {row.tags.map((tag) => (
                                  <span key={tag} className="weeklies-tag">
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                            {row.times && row.times.length > 0 ? (
                              <div className="weeklies-times">
                                {row.times.map((time) => (
                                  <span key={time} className="weeklies-time">
                                    {time}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </div>
                          <div className="weeklies-checks">
                            {row.checks.map((item) => {
                              const done = checked.has(item.key);
                              const isPending = pending.has(item.key);
                              const showLabel = row.checks.length > 1 || item.label !== "Feito";
                              return (
                                <button
                                  key={item.key}
                                  type="button"
                                  className={`weeklies-check${done ? " checked" : ""}${isPending ? " pending" : ""}`}
                                  aria-pressed={done}
                                  aria-label={`${row.title} ${item.label}`}
                                  onClick={() => toggle(item.key, !done)}
                                >
                                  <span className="weeklies-box" aria-hidden="true">
                                    {done ? "✓" : ""}
                                  </span>
                                  {showLabel ? <span>{item.label}</span> : null}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
