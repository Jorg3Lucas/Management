"use client";

import { useMemo, useState } from "react";
import type { WeekliesSection } from "@/lib/weeklies/catalog";

type Props = {
  sections: WeekliesSection[];
  checked: Set<string>;
  pending: Set<string>;
  todayWeekday: number;
  onToggle: (key: string, value: boolean) => Promise<void> | void;
};

const SECTION_SHORT: Record<string, string> = {
  schedule: "My Schedule",
  expeditions: "Expeditions",
  kent: "Kent Bosses",
  dungeons: "Dungeons & Bosses",
  summons: "Weekly Summons",
  monthly: "Monthly Mission",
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

export function WeekliesChecklist({ sections, checked, pending, todayWeekday, onToggle }: Props) {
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

  const [activeSectionId, setActiveSectionId] = useState<string>(() => {
    for (const section of sections) {
      if (sectionKeys(section).some((key) => !checked.has(key))) return section.id;
    }
    return sections[0]?.id ?? "";
  });

  const activeIndex = Math.max(
    0,
    sections.findIndex((section) => section.id === activeSectionId),
  );
  const activeSection = sections[activeIndex] ?? sections[0];
  const activeStat = sectionStats[activeIndex];

  const totalDone = sectionStats.reduce((sum, stat) => sum + stat.done, 0);
  const totalItems = sectionStats.reduce((sum, stat) => sum + stat.total, 0);
  const overallPercent = totalItems === 0 ? 0 : Math.round((totalDone / totalItems) * 100);

  function statOf(sectionId: string) {
    return sectionStats.find((item) => item.id === sectionId);
  }

  return (
    <div className="weeklies-board">
      <div className="weeklies-overview card">
        <div>
          <div className="weeklies-kicker">Period progress</div>
          <div className="weeklies-progress-top">
            <div className="weeklies-progress-count">
              <strong>{totalDone}</strong>
              <span>of {totalItems} tasks completed</span>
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
          aria-label="Overall checklist progress"
        >
          <span style={{ width: `${overallPercent}%` }} />
        </div>
      </div>

      <div className="weeklies-section-tabs" role="tablist" aria-label="Checklist sections">
        {sections.map((section) => {
          const stat = statOf(section.id);
          const percent = stat?.percent ?? 0;
          const isActive = section.id === activeSection?.id;
          return (
            <button
              key={section.id}
              type="button"
              role="tab"
              id={`weeklies-section-tab-${section.id}`}
              aria-selected={isActive}
              aria-controls={`weeklies-${section.id}`}
              className={`weeklies-section-tab${isActive ? " active" : ""}${percent === 100 ? " complete" : ""}`}
              onClick={() => setActiveSectionId(section.id)}
            >
              <span className="weeklies-section-tab-top">
                <span className="weeklies-section-tab-title">
                  {SECTION_SHORT[section.id] ?? section.title}
                </span>
                <span className="weeklies-section-tab-count">
                  {stat?.done ?? 0}/{stat?.total ?? 0}
                </span>
              </span>
              <span className="weeklies-section-tab-bar" aria-hidden="true">
                <span style={{ width: `${percent}%` }} />
              </span>
            </button>
          );
        })}
      </div>

      {activeSection ? (
        <section
          key={activeSection.id}
          id={`weeklies-${activeSection.id}`}
          role="tabpanel"
          aria-labelledby={`weeklies-section-tab-${activeSection.id}`}
          className="card weeklies-section"
        >
          <div className="card-head weeklies-section-head">
            <div className="weeklies-section-heading">
              <div className="card-title">{activeSection.title}</div>
              {activeSection.subtitle ? <div className="card-sub">{activeSection.subtitle}</div> : null}
            </div>
            <div className="weeklies-section-progress">
              <span className="weeklies-section-percent">{activeStat?.percent ?? 0}%</span>
              <span className={`badge ${(activeStat?.percent ?? 0) === 100 ? "ok" : ""}`}>
                {activeStat?.done ?? 0}/{activeStat?.total ?? 0}
              </span>
            </div>
          </div>
          <div className="weeklies-section-meter" aria-hidden="true">
            <span style={{ width: `${activeStat?.percent ?? 0}%` }} />
          </div>
          <div className="card-body weeklies-section-body">
            {activeSection.groups.map((group) => (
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
                            {isToday ? <span className="badge ok weeklies-today-badge">today</span> : null}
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
                                onClick={() => void onToggle(item.key, !isChecked)}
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
          <div className="weeklies-section-nav">
            <button
              type="button"
              className="btn ghost sm"
              disabled={activeIndex === 0}
              onClick={() => setActiveSectionId(sections[activeIndex - 1].id)}
            >
              ← Previous section
            </button>
            <span className="weeklies-section-nav-pos">
              Section {activeIndex + 1} of {sections.length}
            </span>
            <button
              type="button"
              className="btn ghost sm"
              disabled={activeIndex >= sections.length - 1}
              onClick={() => setActiveSectionId(sections[activeIndex + 1].id)}
            >
              Next section →
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
