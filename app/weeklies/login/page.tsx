import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getWeekliesUser } from "@/lib/weeklies/auth";
import { weekliesAppName } from "@/lib/weeklies/config";
import { loginWeekliesAction } from "./actions";

export const metadata: Metadata = { title: "Log in" };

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
            The MIR4 routine <span>in one place.</span>
          </h1>
          <p className="login-copy">
            Weekly and monthly checklists for expeditions, bosses, portals, summons, and missions — each friend with
            their own account and named tabs for every game account.
          </p>
          <div className="login-points">
            <div className="login-point">✓ Saves checks per tab on your account</div>
            <div className="login-point">✓ Resets automatically every week and month</div>
            <div className="login-point">✓ Separate subsystem from the admin panel</div>
          </div>
        </div>
        <div className="login-foot">
          <Link href="/login">Go to the MIR4 Ranking Ops panel →</Link>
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
          <h2>Log in</h2>
          <p className="sub">Use the account created by the administrator.</p>
        </div>

        {params.error ? <div className="alert error">{params.error}</div> : null}

        <form className="login-form" action={loginWeekliesAction}>
          <div className="field">
            <label htmlFor="username">Username</label>
            <input id="username" name="username" type="text" autoComplete="username" autoFocus required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          <button className="btn primary" type="submit">
            Log in
          </button>
        </form>

        <p className="login-hint">
          No account yet? Ask the administrator to create your access in <strong>Accounts</strong>.
        </p>
      </section>
    </div>
  );
}
