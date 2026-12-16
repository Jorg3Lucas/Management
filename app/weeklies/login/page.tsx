import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getWeekliesUser } from "@/lib/weeklies/auth";
import { weekliesAppName } from "@/lib/weeklies/config";
import { loginWeekliesAction } from "./actions";

export const metadata: Metadata = { title: "Entrar" };

export default async function WeekliesLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getWeekliesUser();
  if (user) redirect("/weeklies");
  const params = await searchParams;
  const appName = weekliesAppName();
  const mark = Array.from(appName.trim())[0]?.toUpperCase() ?? "M";

  return (
    <div className="login-shell weeklies-login">
      <aside className="login-side">
        <div>
          <div className="login-brand">
            <div className="brand-mark">{mark}</div>
            <div className="brand-text">
              <span className="brand-title">{appName}</span>
              <span className="brand-sub">MIR4 Checklist</span>
            </div>
          </div>
          <h1 className="login-title">
            A rotina do MIR4 <span>em um só lugar.</span>
          </h1>
          <p className="login-copy">
            Checklists semanais e mensais de expedições, chefes, portais, summons e missões — cada amigo com a própria
            conta e abas nomeadas para cada conta do jogo.
          </p>
          <div className="login-points">
            <div className="login-point">✓ Salva as marcações por aba da sua conta</div>
            <div className="login-point">✓ Reseta automaticamente por semana e por mês</div>
            <div className="login-point">✓ Subsistema separado do painel administrativo</div>
          </div>
        </div>
        <div className="login-foot">
          <Link href="/login">Ir para o painel MIR4 Ranking Ops →</Link>
        </div>
      </aside>

      <section className="login-form-wrap">
        <div className="weeklies-login-mobile-brand">
          <div className="brand-mark">{mark}</div>
          <div className="brand-text">
            <span className="brand-title">{appName}</span>
            <span className="brand-sub">MIR4 Checklist</span>
          </div>
        </div>
        <div>
          <h2>Entrar</h2>
          <p className="sub">Use a conta criada pelo administrador.</p>
        </div>

        {params.error ? <div className="alert error">{params.error}</div> : null}

        <form className="login-form" action={loginWeekliesAction}>
          <div className="field">
            <label htmlFor="username">Usuário</label>
            <input id="username" name="username" type="text" autoComplete="username" autoFocus required />
          </div>
          <div className="field">
            <label htmlFor="password">Senha</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          <button className="btn primary" type="submit">
            Entrar
          </button>
        </form>

        <p className="login-hint">
          Ainda não tem conta? Peça para o administrador criar o seu acesso em <strong>Contas</strong>.
        </p>
      </section>
    </div>
  );
}
