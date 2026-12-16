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

export const metadata: Metadata = { title: "Accounts" };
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
          <h1 className="page-title">Accounts</h1>
          <p className="page-sub">
            Create access for your friends and control who can use the checklist. Each person can create their own
            tabs named after their accounts.
          </p>
        </div>
        <div className="head-actions">
          <span className="badge">{users.length} account(s)</span>
        </div>
      </div>

      {flash.error ? <div className="alert error">{flash.error}</div> : null}
      {flash.ok ? <div className="alert ok">{flash.ok}</div> : null}

      <details className="panel" open>
        <summary>New account</summary>
        <div className="panel-body">
          <form action={createWeekliesUserAction}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="username">Username</label>
                <input id="username" name="username" type="text" maxLength={32} required placeholder="e.g. joao" />
              </div>
              <div className="field">
                <label htmlFor="displayName">Display name</label>
                <input id="displayName" name="displayName" type="text" maxLength={60} required placeholder="John" />
              </div>
              <div className="field">
                <label htmlFor="password">Initial password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  minLength={8}
                  autoComplete="new-password"
                  required
                  placeholder="at least 8 characters"
                />
              </div>
              <div className="field">
                <label htmlFor="role">Role</label>
                <select id="role" name="role" defaultValue="MEMBER">
                  <option value="MEMBER">Member</option>
                  <option value="ADMIN">Administrator</option>
                </select>
              </div>
            </div>
            <button className="btn primary" type="submit">
              Create account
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
                    {user.role === "ADMIN" ? "Administrator" : "Member"} · created {formatDate(user.createdAt)}
                  </div>
                </div>
              </div>
              <span className={`badge ${user.active ? "ok" : "err"}`}>{user.active ? "Active" : "Disabled"}</span>
            </div>
            <div className="card-body">
              <div className="weeklies-user-actions">
                <form action={resetWeekliesPasswordAction} className="weeklies-inline-form">
                  <input type="hidden" name="userId" value={user.id} />
                  <input
                    name="password"
                    type="password"
                    minLength={8}
                    placeholder="New password"
                    autoComplete="new-password"
                    required
                  />
                  <button className="btn ghost sm" type="submit">
                    Reset password
                  </button>
                </form>
                {user.id === admin.id ? (
                  <span className="card-sub">Your account</span>
                ) : (
                  <form action={toggleWeekliesUserActiveAction}>
                    <input type="hidden" name="userId" value={user.id} />
                    <button className={`btn sm ${user.active ? "danger" : "ok"}`} type="submit">
                      {user.active ? "Disable" : "Enable"}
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
