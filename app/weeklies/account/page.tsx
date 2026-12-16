import type { Metadata } from "next";
import Link from "next/link";
import { requireArkeUser } from "@/lib/arke/auth";
import { arkeAppName } from "@/lib/arke/config";
import { logoutArkeAction } from "../actions";
import { changeArkePasswordAction } from "./actions";

export const metadata: Metadata = { title: "Minha conta" };
export const dynamic = "force-dynamic";

export default async function ArkeAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const user = await requireArkeUser();
  const flash = await searchParams;
  const appName = arkeAppName();

  return (
    <div className="arke-page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{appName}</p>
          <h1 className="page-title">Minha conta</h1>
          <p className="page-sub">Seus dados de acesso ao checklist.</p>
        </div>
        <div className="head-actions">
          <Link href="/weeklies" className="btn ghost sm">
            Voltar ao checklist
          </Link>
        </div>
      </div>

      {flash.error ? <div className="alert error">{flash.error}</div> : null}
      {flash.ok ? <div className="alert ok">{flash.ok}</div> : null}

      <div className="grid cols-2">
        <section className="card">
          <div className="card-head">
            <div className="card-title">Perfil</div>
          </div>
          <div className="card-body">
            <div className="stack">
              <div>
                <div className="field-label">Usuário</div>
                <div className="user-name">{user.username}</div>
              </div>
              <div>
                <div className="field-label">Nome de exibição</div>
                <div className="user-name">{user.displayName}</div>
              </div>
              <div>
                <div className="field-label">Papel</div>
                <div className="user-name">{user.role === "ADMIN" ? "Administrador" : "Membro"}</div>
              </div>
              <form action={logoutArkeAction}>
                <button className="btn ghost" type="submit">
                  Sair da conta
                </button>
              </form>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Alterar senha</div>
              <div className="card-sub">As outras sessões desta conta serão encerradas.</div>
            </div>
          </div>
          <div className="card-body">
            <form action={changeArkePasswordAction} className="login-form">
              <div className="field">
                <label htmlFor="currentPassword">Senha atual</label>
                <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
              </div>
              <div className="field">
                <label htmlFor="password">Nova senha</label>
                <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
              </div>
              <div className="field">
                <label htmlFor="confirmPassword">Confirmar nova senha</label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
              <button className="btn primary" type="submit">
                Salvar nova senha
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
