import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { getWeekliesUser } from "@/lib/weeklies/auth";
import { weekliesAppName } from "@/lib/weeklies/config";
import { WeekliesNav } from "@/components/WeekliesNav";
import { ScrollKeeper } from "@/components/ScrollKeeper";
import { ThemeToggle } from "@/components/ThemeToggle";

export function generateMetadata(): Metadata {
  const appName = weekliesAppName();
  return {
    title: {
      default: `${appName} · MIR4 Checklist`,
      template: `%s · ${appName}`,
    },
    description: "MIR4 schedule and checklist with one tab per account.",
  };
}

export default async function WeekliesLayout({ children }: { children: ReactNode }) {
  const user = await getWeekliesUser();
  const appName = weekliesAppName();
  const mark = Array.from(appName.trim())[0]?.toUpperCase() ?? "M";

  return (
    <div className="weeklies-shell">
      <ScrollKeeper />
      {user ? (
        <header className="weeklies-topbar">
          <Link href="/weeklies" className="weeklies-brand">
            <div className="brand-mark">{mark}</div>
            <div className="brand-text">
              <span className="brand-title">{appName}</span>
              <span className="brand-sub">MIR4 Checklist</span>
            </div>
          </Link>
          <WeekliesNav isAdmin={user.role === "ADMIN"} />
          <ThemeToggle className="weeklies-theme-toggle" />
          <div className="weeklies-user" title={user.displayName}>
            <span className="avatar">{Array.from(user.displayName.trim() || user.username)[0]?.toUpperCase() ?? "?"}</span>
            <span className="weeklies-user-name">{user.displayName}</span>
          </div>
        </header>
      ) : null}
      <main className={user ? "weeklies-main" : "weeklies-public"}>{children}</main>
    </div>
  );
}
