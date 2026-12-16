import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { execute, queryAll, queryOne } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { weekliesAppName } from "./config";
import { ensureDefaultWeekliesTab } from "./tabs";

const COOKIE_NAME = "weeklies_session";
const SESSION_DAYS = 14;

export type WeekliesRole = "ADMIN" | "MEMBER";

export type WeekliesUser = {
  id: number;
  username: string;
  displayName: string;
  role: WeekliesRole;
  active: number;
  createdAt: string;
};

type WeekliesUserRow = {
  id: number;
  username: string;
  display_name: string;
  password_hash: string;
  role: WeekliesRole;
  active: number;
  created_at: string;
};

function toUser(row: WeekliesUserRow): WeekliesUser {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    active: row.active,
    createdAt: row.created_at,
  };
}

export async function createWeekliesSession(userId: number): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  execute(
    "INSERT INTO weeklies_sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    token,
    userId,
    createdAt.toISOString(),
    expiresAt.toISOString(),
  );

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroyWeekliesSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (token) execute("DELETE FROM weeklies_sessions WHERE token = ?", token);
  store.delete(COOKIE_NAME);
}

export async function getWeekliesUser(): Promise<WeekliesUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const row = queryOne<WeekliesUserRow>(
    `SELECT u.* FROM weeklies_sessions s
     JOIN weeklies_users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > ?`,
    token,
    new Date().toISOString(),
  );

  if (!row || !row.active) return null;
  return toUser(row);
}

export async function requireWeekliesUser(): Promise<WeekliesUser> {
  const user = await getWeekliesUser();
  if (!user) redirect("/weeklies/login");
  return user;
}

export async function requireWeekliesAdmin(): Promise<WeekliesUser> {
  const user = await requireWeekliesUser();
  if (user.role !== "ADMIN")
    redirect("/weeklies?error=" + encodeURIComponent(`Access restricted to the ${weekliesAppName()} administrator.`));
  return user;
}

export function verifyWeekliesCredentials(username: string, password: string): WeekliesUser | null {
  const row = queryOne<WeekliesUserRow>(
    "SELECT * FROM weeklies_users WHERE username = ? COLLATE NOCASE",
    username,
  );
  if (!row || !row.active) return null;
  return verifyPassword(password, row.password_hash) ? toUser(row) : null;
}

export function verifyWeekliesUserPassword(userId: number, password: string): boolean {
  const row = queryOne<{ password_hash: string }>("SELECT password_hash FROM weeklies_users WHERE id = ?", userId);
  return row ? verifyPassword(password, row.password_hash) : false;
}

/** Changes the user's own password; keeps only the current session. */
export async function changeOwnWeekliesPassword(userId: number, password: string): Promise<void> {
  execute("UPDATE weeklies_users SET password_hash = ? WHERE id = ?", hashPassword(password), userId);
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value ?? "";
  execute("DELETE FROM weeklies_sessions WHERE user_id = ? AND token <> ?", userId, token);
}

export function listWeekliesUsers(): WeekliesUser[] {
  return queryAll<WeekliesUserRow>(
    "SELECT * FROM weeklies_users ORDER BY role = 'ADMIN' DESC, username COLLATE NOCASE ASC",
  ).map(toUser);
}

export function getWeekliesUserById(id: number): WeekliesUser | undefined {
  const row = queryOne<WeekliesUserRow>("SELECT * FROM weeklies_users WHERE id = ?", id);
  return row ? toUser(row) : undefined;
}

export function countWeekliesAdmins(): number {
  const row = queryOne<{ total: number }>(
    "SELECT COUNT(*) AS total FROM weeklies_users WHERE role = 'ADMIN' AND active = 1",
  );
  return row?.total ?? 0;
}

export function createWeekliesUser(input: {
  username: string;
  displayName: string;
  password: string;
  role: WeekliesRole;
}): number {
  const result = execute(
    `INSERT INTO weeklies_users (username, display_name, password_hash, role, active, created_at)
     VALUES (?, ?, ?, ?, 1, ?)`,
    input.username,
    input.displayName,
    hashPassword(input.password),
    input.role,
    new Date().toISOString(),
  );
  ensureDefaultWeekliesTab(result.lastInsertRowid, input.displayName);
  return result.lastInsertRowid;
}

export function resetWeekliesPassword(userId: number, password: string): void {
  execute("UPDATE weeklies_users SET password_hash = ? WHERE id = ?", hashPassword(password), userId);
  execute("DELETE FROM weeklies_sessions WHERE user_id = ?", userId);
}

export function setWeekliesUserActive(userId: number, active: boolean): void {
  execute("UPDATE weeklies_users SET active = ? WHERE id = ?", active ? 1 : 0, userId);
  if (!active) execute("DELETE FROM weeklies_sessions WHERE user_id = ?", userId);
}

export function setWeekliesUserRole(userId: number, role: WeekliesRole): void {
  execute("UPDATE weeklies_users SET role = ? WHERE id = ?", role, userId);
}
