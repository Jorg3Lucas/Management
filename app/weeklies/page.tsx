import type { Metadata } from "next";
import Link from "next/link";
import { requireWeekliesUser } from "@/lib/weeklies/auth";
import { weekliesAppName } from "@/lib/weeklies/config";
import {
  WEEKLIES_SECTIONS,
  WEEKLIES_TOTAL_ITEMS,
  weekliesPeriodLabel,
  weekliesTodayWeekday,
} from "@/lib/weeklies/catalog";
import { getWeekliesProgress } from "@/lib/weeklies/progress";
import { ensureDefaultWeekliesTab, getWeekliesTab, listWeekliesTabs } from "@/lib/weeklies/tabs";
import { WeekliesChecklist } from "@/components/WeekliesChecklist";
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

  return (
    <div className="weeklies-page">
      <div className="weeklies-tabbar">
        <div className="weeklies-tabs" aria-label="Abas de checklist">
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
            placeholder="Nome da nova aba (ex: conta)"
            aria-label="Nome da nova aba"
            required
          />
          <button className="btn primary sm" type="submit">
            + Nova aba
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
            Checklist semanal e mensal do MIR4, salvo nesta aba da sua conta. {checked.length} de {WEEKLIES_TOTAL_ITEMS}{" "}
            marcações feitas neste período.
          </p>
        </div>
        <div className="head-actions">
          <span className="badge gold">Semanal · {weekliesPeriodLabel("weekly")}</span>
          <span className="badge purple">Mensal · {weekliesPeriodLabel("monthly")}</span>
        </div>
      </div>

      {flash.error ? <div className="alert error">{flash.error}</div> : null}

      <WeekliesChecklist
        key={activeTab.id}
        tabId={activeTab.id}
        sections={WEEKLIES_SECTIONS}
        initialChecked={checked}
        todayWeekday={weekliesTodayWeekday()}
      />
    </div>
  );
}
