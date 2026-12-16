import type { Metadata } from "next";
import Link from "next/link";
import { requireWeekliesUser } from "@/lib/weeklies/auth";
import { weekliesAppName } from "@/lib/weeklies/config";
import { logoutWeekliesAction } from "../actions";
import { changeWeekliesPasswordAction } from "./actions";

export const metadata: Metadata = { title: "My account" };
export const dynamic = "force-dynamic";

export default async function WeekliesAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const user = await requireWeekliesUser();
  const flash = await searchParams;
  const appName = weekliesAppName();

  return (
    <div className="weeklies-page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{appName}</p>
          <h1 className="page-title">My account</h1>
          <p className="page-sub">Your checklist access details.</p>
        </div>
        <div className="head-actions">
          <Link href="/weeklies" className="btn ghost sm">
            Back to checklist
          </Link>
        </div>
      </div>

      {flash.error ? <div className="alert error">{flash.error}</div> : null}
      {flash.ok ? <div className="alert ok">{flash.ok}</div> : null}

      <div className="grid cols-2">
        <section className="card">
          <div className="card-head">
            <div className="card-title">Profile</div>
          </div>
          <div className="card-body">
            <div className="stack">
              <div>
                <div className="field-label">Username</div>
                <div className="user-name">{user.username}</div>
              </div>
              <div>
                <div className="field-label">Display name</div>
                <div className="user-name">{user.displayName}</div>
              </div>
              <div>
                <div className="field-label">Role</div>
                <div className="user-name">{user.role === "ADMIN" ? "Administrator" : "Member"}</div>
              </div>
              <form action={logoutWeekliesAction}>
                <button className="btn ghost" type="submit">
                  Log out
                </button>
              </form>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Change password</div>
              <div className="card-sub">Other sessions on this account will be signed out.</div>
            </div>
          </div>
          <div className="card-body">
            <form action={changeWeekliesPasswordAction} className="login-form">
              <div className="field">
                <label htmlFor="currentPassword">Current password</label>
                <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
              </div>
              <div className="field">
                <label htmlFor="password">New password</label>
                <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
              </div>
              <div className="field">
                <label htmlFor="confirmPassword">Confirm new password</label>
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
                Save new password
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
