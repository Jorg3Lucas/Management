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
        const total = keys.length;
        const percent = total > 0 ? Math.round((done / total) * 100) : 0;
        return { id: section.id, done, total, percent };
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

  function statOf(sectionId: string) {
    return sectionStats.find((item) => item.id === sectionId);
  }

  return (
    <div className="weeklies-board">
      <div className="weeklies-overview card">
        <div>
          <div className="weeklies-kicker">Progresso do período</div>
          <div className="weeklies-progress-top">
            <div className="weeklies-progress-count">
              <strong>{totalDone}</strong>
              <span>de {totalItems} tarefas concluídas</span>
            </div>
            <div className="weeklies-progress-pct">{overallPercent}%</div>
          </div>
        </div>
        <div
          className="weeklies-overview-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={overallPercent}
          aria-label="Progresso total do checklist"
        >
          <span style={{ width: `${overallPercent}%` }} />
        </div>
        <div className="weeklies-section-links">
          {sections.map((section) => {
            const stat = statOf(section.id);
            const percent = stat?.percent ?? 0;
            return (
              <a
                key={section.id}
                href={`#weeklies-${section.id}`}
                className={`weeklies-section-link${percent === 100 ? " complete" : ""}`}
              >
                <span className="weeklies-section-link-top">
                  <span className="weeklies-section-link-title">{section.title}</span>
                  <span className="weeklies-section-count">
                    {stat?.done ?? 0}/{stat?.total ?? 0}
                  </span>
                </span>
                <span className="weeklies-section-link-bar" aria-hidden="true">
                  <span style={{ width: `${percent}%` }} />
                </span>
              </a>
            );
          })}
        </div>
      </div>

      {sections.map((section) => {
        const stat = statOf(section.id);
        const done = stat?.done ?? 0;
        const total = stat?.total ?? 0;
        const percent = stat?.percent ?? 0;
        return (
          <section key={section.id} id={`weeklies-${section.id}`} className="card weeklies-section">
            <div className="card-head weeklies-section-head">
              <div className="weeklies-section-heading">
                <div className="card-title">{section.title}</div>
                {section.subtitle ? <div className="card-sub">{section.subtitle}</div> : null}
              </div>
              <div className="weeklies-section-progress">
                <span className="weeklies-section-percent">{percent}%</span>
                <span className={`badge ${percent === 100 ? "ok" : ""}`}>
                  {done}/{total}
                </span>
              </div>
            </div>
            <div className="weeklies-section-meter" aria-hidden="true">
              <span style={{ width: `${percent}%` }} />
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
                      const rowDone = row.checks.length > 0 && row.checks.every((item) => checked.has(item.key));
                      return (
                        <div
                          key={row.id}
                          className={`weeklies-row${isToday ? " today" : ""}${rowDone ? " done" : ""}`}
                        >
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
                              const isChecked = checked.has(item.key);
                              const isPending = pending.has(item.key);
                              return (
                                <button
                                  key={item.key}
                                  type="button"
                                  className={`weeklies-check${isChecked ? " checked" : ""}${isPending ? " pending" : ""}`}
                                  aria-pressed={isChecked}
                                  aria-label={`${row.title} — ${item.label}`}
                                  onClick={() => toggle(item.key, !isChecked)}
                                >
                                  <span className="weeklies-box" aria-hidden="true">
                                    {isChecked ? "✓" : ""}
                                  </span>
                                  <span>{item.label}</span>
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
