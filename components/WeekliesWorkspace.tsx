"use client";

import { useState } from "react";
import type { WeekliesBossSpawn, WeekliesSection } from "@/lib/weeklies/catalog";
import { toggleWeekliesAction } from "@/app/weeklies/actions";
import { WeekliesBossTimers } from "./WeekliesBossTimers";
import { WeekliesChecklist } from "./WeekliesChecklist";
import { useTabScroll } from "./useTabScroll";

type View = "spawns" | "checklist";

type Props = {
  tabId: number;
  sections: WeekliesSection[];
  spawns: WeekliesBossSpawn[];
  initialChecked: string[];
  todayWeekday: number;
};

function countSectionItems(sections: WeekliesSection[]): number {
  let total = 0;
  for (const section of sections) {
    for (const group of section.groups) {
      for (const row of group.rows) total += row.checks.length;
    }
  }
  return total;
}

function firstOpenSection(sections: WeekliesSection[], checked: Set<string>): string {
  for (const section of sections) {
    for (const group of section.groups) {
      for (const row of group.rows) {
        if (row.checks.some((item) => !checked.has(item.key))) return section.id;
      }
    }
  }
  return sections[0]?.id ?? "";
}

export function WeekliesWorkspace({ tabId, sections, spawns, initialChecked, todayWeekday }: Props) {
  const [view, setView] = useState<View>("spawns");
  const [checked, setChecked] = useState<Set<string>>(() => new Set(initialChecked));
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const [spawnTabKey, setSpawnTabKey] = useState("upcoming");
  const [sectionTabKey, setSectionTabKey] = useState(() =>
    firstOpenSection(sections, new Set(initialChecked)),
  );
  const scrollKey = view === "spawns" ? `spawns:${spawnTabKey}` : `checklist:${sectionTabKey}`;
  useTabScroll(scrollKey);

  const totalItems = countSectionItems(sections);
  const totalDone = [...checked].filter((key) => {
    // Only count keys that still belong to the current catalog.
    for (const section of sections) {
      for (const group of section.groups) {
        for (const row of group.rows) {
          if (row.checks.some((item) => item.key === key)) return true;
        }
      }
    }
    return false;
  }).length;
  const deadCount = spawns.filter((spawn) => checked.has(spawn.checkKey)).length;
  const aliveCount = spawns.length - deadCount;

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
        // Expired session: redirect to login.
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
    <div className="weeklies-workspace">
      <div className="weeklies-subtabs" role="tablist" aria-label="Tab sections">
        <button
          type="button"
          role="tab"
          id="weeklies-tab-spawns"
          aria-selected={view === "spawns"}
          aria-controls="weeklies-panel-spawns"
          className={`weeklies-subtab${view === "spawns" ? " active" : ""}`}
          onClick={() => setView("spawns")}
        >
          <span className="weeklies-subtab-label">Weekly Spawns</span>
          <span className="weeklies-subtab-count">
            {aliveCount} alive · {deadCount} dead
          </span>
        </button>
        <button
          type="button"
          role="tab"
          id="weeklies-tab-checklist"
          aria-selected={view === "checklist"}
          aria-controls="weeklies-panel-checklist"
          className={`weeklies-subtab${view === "checklist" ? " active" : ""}`}
          onClick={() => setView("checklist")}
        >
          <span className="weeklies-subtab-label">Checklist</span>
          <span className="weeklies-subtab-count">
            {totalDone}/{totalItems} done
          </span>
        </button>
      </div>

      <div
        id="weeklies-panel-spawns"
        role="tabpanel"
        aria-labelledby="weeklies-tab-spawns"
        className="weeklies-subpanel"
        hidden={view !== "spawns"}
      >
        <WeekliesBossTimers
          rows={spawns}
          checked={checked}
          pending={pending}
          onToggle={toggle}
          onTabChange={setSpawnTabKey}
        />
      </div>
      <div
        id="weeklies-panel-checklist"
        role="tabpanel"
        aria-labelledby="weeklies-tab-checklist"
        className="weeklies-subpanel"
        hidden={view !== "checklist"}
      >
        <WeekliesChecklist
          sections={sections}
          checked={checked}
          pending={pending}
          todayWeekday={todayWeekday}
          onToggle={toggle}
          onTabChange={setSectionTabKey}
        />
      </div>
    </div>
  );
}
