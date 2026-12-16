import type { Metadata } from "next";
import Link from "next/link";
import { requireWeekliesUser } from "@/lib/weeklies/auth";
import { weekliesAppName } from "@/lib/weeklies/config";
import {
  WEEKLIES_SECTIONS,
  weekliesKentSpawns,
  weekliesPeriodLabel,
  weekliesTodayWeekday,
} from "@/lib/weeklies/catalog";
import { getWeekliesProgress } from "@/lib/weeklies/progress";
import { ensureDefaultWeekliesTab, getWeekliesTab, listWeekliesTabs } from "@/lib/weeklies/tabs";
import { WeekliesWorkspace } from "@/components/WeekliesWorkspace";
import { createWeekliesTabAction } from "./actions";

export const metadata: Metadata = { title: "Checklist" };
export const dynamic = "force-dynamic";

export default async function WeekliesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; error?: string }>;
}) {
  const user = await requireWeekliesUser();
  const flash = await searchParams;
  const appName = weekliesAppName();

  ensureDefaultWeekliesTab(user.id, user.displayName);
  const tabs = listWeekliesTabs(user.id);
  const requestedId = Number(flash.tab);
  const activeTab =
    (Number.isFinite(requestedId) ? getWeekliesTab(user.id, requestedId) : undefined) ?? tabs[0];

  const progress = getWeekliesProgress(activeTab.id);
  const checked = [...progress];
  const spawns = weekliesKentSpawns();
  const totalItems = WEEKLIES_SECTIONS.reduce(
    (sum, section) =>
      sum +
      section.groups.reduce(
        (groupSum, group) => groupSum + group.rows.reduce((rowSum, row) => rowSum + row.checks.length, 0),
        0,
      ),
    0,
  );

  return (
    <div className="weeklies-page">
      <div className="weeklies-tabbar">
        <div className="weeklies-tabs" aria-label="Checklist tabs">
          {tabs.map((tab) => (
            <Link
              key={tab.id}
              href={`/weeklies?tab=${tab.id}`}
              className={`weeklies-tab${tab.id === activeTab.id ? " active" : ""}`}
              aria-current={tab.id === activeTab.id ? "page" : undefined}
            >
              {tab.name}
            </Link>
          ))}
        </div>
        <form action={createWeekliesTabAction} className="weeklies-tab-new">
          <input
            name="name"
            type="text"
            maxLength={40}
            placeholder="New tab name (e.g. account)"
            aria-label="New tab name"
            required
          />
          <button className="btn primary sm" type="submit">
            + New tab
          </button>
        </form>
      </div>

      <div className="page-head">
        <div>
          <p className="eyebrow">{appName}</p>
          <h1 className="page-title">
            <span className="weeklies-title-mark">My Schedule</span> {activeTab.name}
          </h1>
          <p className="page-sub">
            Weekly spawns and MIR4 checklist, saved to this tab of your account. {checked.length} of {totalItems}{" "}
            items checked this period.
          </p>
        </div>
        <div className="head-actions">
          <span className="badge gold">Weekly · {weekliesPeriodLabel("weekly")}</span>
          <span className="badge purple">Monthly · {weekliesPeriodLabel("monthly")}</span>
        </div>
      </div>

      {flash.error ? <div className="alert error">{flash.error}</div> : null}

      <WeekliesWorkspace
        key={activeTab.id}
        tabId={activeTab.id}
        sections={WEEKLIES_SECTIONS}
        spawns={spawns}
        initialChecked={checked}
        todayWeekday={weekliesTodayWeekday()}
      />
    </div>
  );
}
