import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { getArkeUser } from "@/lib/arke/auth";
import { arkeAppName } from "@/lib/arke/config";
import { logoutArkeAction } from "./actions";

export function generateMetadata(): Metadata {
  const appName = arkeAppName();
  return {
    title: {
      default: `${appName} · MIR4 Checklist`,
      template: `%s · ${appName}`,
    },
    description: "Agenda e checklist do MIR4 com abas por conta.",
  };
}

export default async function ArkeLayout({ children }: { children: ReactNode }) {
  const user = await getArkeUser();
  const appName = arkeAppName();
  const mark = Array.from(appName.trim())[0]?.toUpperCase() ?? "M";

  return (
    <div className="arke-shell">
      {user ? (
        <header className="arke-topbar">
          <Link href="/weeklies" className="arke-brand">
            <div className="brand-mark">{mark}</div>
            <div className="brand-text">
              <span className="brand-title">{appName}</span>
              <span className="brand-sub">MIR4 Checklist</span>
            </div>
          </Link>
          <nav className="arke-nav" aria-label="Navegação">
            <Link href="/weeklies">Checklist</Link>
            {user.role === "ADMIN" ? <Link href="/weeklies/users">Contas</Link> : null}
            <Link href="/weeklies/account">Minha conta</Link>
            <form action={logoutArkeAction}>
              <button className="btn ghost sm" type="submit">
                Sair
              </button>
            </form>
          </nav>
          <div className="arke-user">
            <span className="avatar">{Array.from(user.displayName.trim() || user.username)[0]?.toUpperCase() ?? "?"}</span>
            <span>{user.displayName}</span>
          </div>
        </header>
      ) : null}
      <main className={user ? "arke-main" : "arke-public"}>{children}</main>
    </div>
  );
}
