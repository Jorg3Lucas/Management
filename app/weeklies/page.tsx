import type { Metadata } from "next";
import Link from "next/link";
import { requireArkeUser } from "@/lib/arke/auth";
import { arkeAppName } from "@/lib/arke/config";
import {
  ARKE_SECTIONS,
  ARKE_TOTAL_ITEMS,
  arkePeriodLabel,
  arkeTodayWeekday,
} from "@/lib/arke/catalog";
import { getArkeProgress } from "@/lib/arke/progress";
import { ensureDefaultArkeTab, getArkeTab, listArkeTabs } from "@/lib/arke/tabs";
import { ArkeChecklist } from "@/components/ArkeChecklist";
import { createArkeTabAction } from "./actions";

export const metadata: Metadata = { title: "Checklist" };
export const dynamic = "force-dynamic";

export default async function ArkePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; error?: string }>;
}) {
  const user = await requireArkeUser();
  const flash = await searchParams;
  const appName = arkeAppName();

  ensureDefaultArkeTab(user.id, user.displayName);
  const tabs = listArkeTabs(user.id);
  const requestedId = Number(flash.tab);
  const activeTab =
    (Number.isFinite(requestedId) ? getArkeTab(user.id, requestedId) : undefined) ?? tabs[0];

  const progress = getArkeProgress(activeTab.id);
  const checked = [...progress];

  return (
    <div className="arke-page">
      <div className="arke-tabs" aria-label="Abas de checklist">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            href={`/weeklies?tab=${tab.id}`}
            className={`arke-tab${tab.id === activeTab.id ? " active" : ""}`}
            aria-current={tab.id === activeTab.id ? "page" : undefined}
          >
            {tab.name}
          </Link>
        ))}
        <form action={createArkeTabAction} className="arke-tab-new">
          <input
            name="name"
            type="text"
            maxLength={40}
            placeholder="Nova aba (ex: nome da conta)"
            aria-label="Nome da nova aba"
            required
          />
          <button className="btn ghost sm" type="submit">
            + Nova aba
          </button>
        </form>
      </div>

      <div className="page-head">
        <div>
          <p className="eyebrow">{appName}</p>
          <h1 className="page-title">
            <span className="arke-title-mark">My Schedule</span> {activeTab.name}
          </h1>
          <p className="page-sub">
            Checklist semanal e mensal do MIR4, salvo nesta aba da sua conta. {checked.length} de {ARKE_TOTAL_ITEMS}{" "}
            marcações feitas neste período.
          </p>
        </div>
        <div className="head-actions">
          <span className="badge gold">Semanal · {arkePeriodLabel("weekly")}</span>
          <span className="badge violet">Mensal · {arkePeriodLabel("monthly")}</span>
        </div>
      </div>

      {flash.error ? <div className="alert error">{flash.error}</div> : null}

      <ArkeChecklist
        key={activeTab.id}
        tabId={activeTab.id}
        sections={ARKE_SECTIONS}
        initialChecked={checked}
        todayWeekday={arkeTodayWeekday()}
      />
    </div>
  );
}
