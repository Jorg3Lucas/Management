import type { Metadata } from "next";
import { requireWeekliesAdmin } from "@/lib/weeklies/auth";
import { listWeekliesUsers } from "@/lib/weeklies/auth";
import { weekliesAppName } from "@/lib/weeklies/config";
import { formatDate } from "@/lib/time";
import {
  createWeekliesUserAction,
  resetWeekliesPasswordAction,
  toggleWeekliesUserActiveAction,
} from "./actions";

export const metadata: Metadata = { title: "Contas" };
export const dynamic = "force-dynamic";

export default async function WeekliesUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const admin = await requireWeekliesAdmin();
  const flash = await searchParams;
  const users = listWeekliesUsers();
  const appName = weekliesAppName();

  return (
    <div className="weeklies-page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{appName}</p>
          <h1 className="page-title">Contas</h1>
          <p className="page-sub">
            Crie acessos para os amigos e controle quem pode entrar no checklist. Cada pessoa pode criar as próprias
            abas com o nome das contas dela.
          </p>
        </div>
        <div className="head-actions">
          <span className="badge">{users.length} conta(s)</span>
        </div>
      </div>

      {flash.error ? <div className="alert error">{flash.error}</div> : null}
      {flash.ok ? <div className="alert ok">{flash.ok}</div> : null}

      <details className="panel" open>
        <summary>Nova conta</summary>
        <div className="panel-body">
          <form action={createWeekliesUserAction}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="username">Usuário</label>
                <input id="username" name="username" type="text" maxLength={32} required placeholder="ex: joao" />
              </div>
              <div className="field">
                <label htmlFor="displayName">Nome de exibição</label>
                <input id="displayName" name="displayName" type="text" maxLength={60} required placeholder="João" />
              </div>
              <div className="field">
                <label htmlFor="password">Senha inicial</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  minLength={8}
                  autoComplete="new-password"
                  required
                  placeholder="mínimo 8 caracteres"
                />
              </div>
              <div className="field">
                <label htmlFor="role">Papel</label>
                <select id="role" name="role" defaultValue="MEMBER">
                  <option value="MEMBER">Membro</option>
                  <option value="ADMIN">Administrador</option>
                </select>
              </div>
            </div>
            <button className="btn primary" type="submit">
              Criar conta
            </button>
          </form>
        </div>
      </details>

      <div className="weeklies-users-list">
        {users.map((user) => (
          <section key={user.id} className={`card weeklies-user-card${user.active ? "" : " inactive"}`}>
            <div className="card-head">
              <div className="weeklies-user-identity">
                <span className="weeklies-user-avatar" aria-hidden="true">
                  {Array.from(user.displayName.trim() || user.username)[0]?.toUpperCase() ?? "?"}
                </span>
                <div>
                  <div className="card-title">
                    {user.displayName}{" "}
                    <span className="weeklies-user-handle">@{user.username}</span>
                  </div>
                  <div className="card-sub">
                    {user.role === "ADMIN" ? "Administrador" : "Membro"} · criado em {formatDate(user.createdAt)}
                  </div>
                </div>
              </div>
              <span className={`badge ${user.active ? "ok" : "err"}`}>{user.active ? "Ativo" : "Desativado"}</span>
            </div>
            <div className="card-body">
              <div className="weeklies-user-actions">
                <form action={resetWeekliesPasswordAction} className="weeklies-inline-form">
                  <input type="hidden" name="userId" value={user.id} />
                  <input
                    name="password"
                    type="password"
                    minLength={8}
                    placeholder="Nova senha"
                    autoComplete="new-password"
                    required
                  />
                  <button className="btn ghost sm" type="submit">
                    Redefinir senha
                  </button>
                </form>
                {user.id === admin.id ? (
                  <span className="card-sub">Sua conta</span>
                ) : (
                  <form action={toggleWeekliesUserActiveAction}>
                    <input type="hidden" name="userId" value={user.id} />
                    <button className={`btn sm ${user.active ? "danger" : "ok"}`} type="submit">
                      {user.active ? "Desativar" : "Ativar"}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
