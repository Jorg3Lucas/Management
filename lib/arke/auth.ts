import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { execute, queryAll, queryOne } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { arkeAppName } from "./config";
import { ensureDefaultArkeTab } from "./tabs";

const COOKIE_NAME = "arke_session";
const SESSION_DAYS = 14;

export type ArkeRole = "ADMIN" | "MEMBER";

export type ArkeUser = {
  id: number;
  username: string;
  displayName: string;
  role: ArkeRole;
  active: number;
  createdAt: string;
};

type ArkeUserRow = {
  id: number;
  username: string;
  display_name: string;
  password_hash: string;
  role: ArkeRole;
  active: number;
  created_at: string;
};

function toUser(row: ArkeUserRow): ArkeUser {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    active: row.active,
    createdAt: row.created_at,
  };
}

export async function createArkeSession(userId: number): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  execute(
    "INSERT INTO arke_sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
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

export async function destroyArkeSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (token) execute("DELETE FROM arke_sessions WHERE token = ?", token);
  store.delete(COOKIE_NAME);
}

export async function getArkeUser(): Promise<ArkeUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const row = queryOne<ArkeUserRow>(
    `SELECT u.* FROM arke_sessions s
     JOIN arke_users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > ?`,
    token,
    new Date().toISOString(),
  );

  if (!row || !row.active) return null;
  return toUser(row);
}

export async function requireArkeUser(): Promise<ArkeUser> {
  const user = await getArkeUser();
  if (!user) redirect("/weeklies/login");
  return user;
}

export async function requireArkeAdmin(): Promise<ArkeUser> {
  const user = await requireArkeUser();
  if (user.role !== "ADMIN")
    redirect("/weeklies?error=" + encodeURIComponent(`Acesso restrito ao administrador do ${arkeAppName()}.`));
  return user;
}

export function verifyArkeCredentials(username: string, password: string): ArkeUser | null {
  const row = queryOne<ArkeUserRow>(
    "SELECT * FROM arke_users WHERE username = ? COLLATE NOCASE",
    username,
  );
  if (!row || !row.active) return null;
  return verifyPassword(password, row.password_hash) ? toUser(row) : null;
}

export function verifyArkeUserPassword(userId: number, password: string): boolean {
  const row = queryOne<{ password_hash: string }>("SELECT password_hash FROM arke_users WHERE id = ?", userId);
  return row ? verifyPassword(password, row.password_hash) : false;
}

/** Troca a senha do próprio usuário; mantém só a sessão atual. */
export async function changeOwnArkePassword(userId: number, password: string): Promise<void> {
  execute("UPDATE arke_users SET password_hash = ? WHERE id = ?", hashPassword(password), userId);
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value ?? "";
  execute("DELETE FROM arke_sessions WHERE user_id = ? AND token <> ?", userId, token);
}

export function listArkeUsers(): ArkeUser[] {
  return queryAll<ArkeUserRow>(
    "SELECT * FROM arke_users ORDER BY role = 'ADMIN' DESC, username COLLATE NOCASE ASC",
  ).map(toUser);
}

export function getArkeUserById(id: number): ArkeUser | undefined {
  const row = queryOne<ArkeUserRow>("SELECT * FROM arke_users WHERE id = ?", id);
  return row ? toUser(row) : undefined;
}

export function countArkeAdmins(): number {
  const row = queryOne<{ total: number }>(
    "SELECT COUNT(*) AS total FROM arke_users WHERE role = 'ADMIN' AND active = 1",
  );
  return row?.total ?? 0;
}

export function createArkeUser(input: {
  username: string;
  displayName: string;
  password: string;
  role: ArkeRole;
}): number {
  const result = execute(
    `INSERT INTO arke_users (username, display_name, password_hash, role, active, created_at)
     VALUES (?, ?, ?, ?, 1, ?)`,
    input.username,
    input.displayName,
    hashPassword(input.password),
    input.role,
    new Date().toISOString(),
  );
  ensureDefaultArkeTab(result.lastInsertRowid, input.displayName);
  return result.lastInsertRowid;
}

export function resetArkePassword(userId: number, password: string): void {
  execute("UPDATE arke_users SET password_hash = ? WHERE id = ?", hashPassword(password), userId);
  execute("DELETE FROM arke_sessions WHERE user_id = ?", userId);
}

export function setArkeUserActive(userId: number, active: boolean): void {
  execute("UPDATE arke_users SET active = ? WHERE id = ?", active ? 1 : 0, userId);
  if (!active) execute("DELETE FROM arke_sessions WHERE user_id = ?", userId);
}

export function setArkeUserRole(userId: number, role: ArkeRole): void {
  execute("UPDATE arke_users SET role = ? WHERE id = ?", role, userId);
}
