import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { getWeekliesUser } from "@/lib/weeklies/auth";
import { weekliesAppName } from "@/lib/weeklies/config";
import { logoutWeekliesAction } from "./actions";

export function generateMetadata(): Metadata {
  const appName = weekliesAppName();
  return {
    title: {
      default: `${appName} · MIR4 Checklist`,
      template: `%s · ${appName}`,
    },
    description: "Agenda e checklist do MIR4 com abas por conta.",
  };
}

export default async function WeekliesLayout({ children }: { children: ReactNode }) {
  const user = await getWeekliesUser();
  const appName = weekliesAppName();
  const mark = Array.from(appName.trim())[0]?.toUpperCase() ?? "M";

  return (
    <div className="weeklies-shell">
      {user ? (
        <header className="weeklies-topbar">
          <Link href="/weeklies" className="weeklies-brand">
            <div className="brand-mark">{mark}</div>
            <div className="brand-text">
              <span className="brand-title">{appName}</span>
              <span className="brand-sub">MIR4 Checklist</span>
            </div>
          </Link>
          <nav className="weeklies-nav" aria-label="Navegação">
            <Link href="/weeklies">Checklist</Link>
            {user.role === "ADMIN" ? <Link href="/weeklies/users">Contas</Link> : null}
            <Link href="/weeklies/account">Minha conta</Link>
            <form action={logoutWeekliesAction}>
              <button className="btn ghost sm" type="submit">
                Sair
              </button>
            </form>
          </nav>
          <div className="weeklies-user">
            <span className="avatar">{Array.from(user.displayName.trim() || user.username)[0]?.toUpperCase() ?? "?"}</span>
            <span>{user.displayName}</span>
          </div>
        </header>
      ) : null}
      <main className={user ? "weeklies-main" : "weeklies-public"}>{children}</main>
    </div>
  );
}
