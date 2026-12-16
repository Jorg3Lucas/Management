"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  countWeekliesAdmins,
  createWeekliesUser,
  getWeekliesUserById,
  requireWeekliesAdmin,
  resetWeekliesPassword,
  setWeekliesUserActive,
  type WeekliesRole,
} from "@/lib/weeklies/auth";
import { validatePassword } from "@/lib/password";

function back(kind: "ok" | "error", message: string): string {
  return `/weeklies/users?${kind}=${encodeURIComponent(message)}`;
}

function cleanText(value: FormDataEntryValue | null, max: number): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export async function createWeekliesUserAction(formData: FormData): Promise<void> {
  await requireWeekliesAdmin();

  const username = cleanText(formData.get("username"), 32).toLowerCase();
  const displayName = cleanText(formData.get("displayName"), 60);
  const password = String(formData.get("password") ?? "");
  const role: WeekliesRole = formData.get("role") === "ADMIN" ? "ADMIN" : "MEMBER";

  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    redirect(back("error", "Username must be 3–32 characters: letters, numbers, dot, hyphen, or _."));
  }
  if (!displayName) redirect(back("error", "Enter a display name."));
  const passwordError = validatePassword(password);
  if (passwordError) redirect(back("error", passwordError));

  try {
    createWeekliesUser({ username, displayName, password, role });
  } catch (error) {
    const duplicate = error instanceof Error && error.message.includes("UNIQUE");
    redirect(back("error", duplicate ? "That username already exists." : "Could not create the account."));
  }

  revalidatePath("/weeklies/users");
  redirect(back("ok", `Account ${username} created.`));
}

export async function resetWeekliesPasswordAction(formData: FormData): Promise<void> {
  const admin = await requireWeekliesAdmin();
  const userId = Number(formData.get("userId"));
  const password = String(formData.get("password") ?? "");
  const target = getWeekliesUserById(userId);

  if (!target) redirect(back("error", "Account not found."));
  const passwordError = validatePassword(password);
  if (passwordError) redirect(back("error", passwordError));

  if (target.id === admin.id) {
    // Own password is changed in My account, where the current session is kept.
    redirect(back("error", "To change your own password, use My account."));
  }

  resetWeekliesPassword(userId, password);
  revalidatePath("/weeklies/users");
  redirect(back("ok", `Password for ${target.username} reset.`));
}

export async function toggleWeekliesUserActiveAction(formData: FormData): Promise<void> {
  const admin = await requireWeekliesAdmin();
  const userId = Number(formData.get("userId"));
  const target = getWeekliesUserById(userId);

  if (!target) redirect(back("error", "Account not found."));
  if (target.id === admin.id) redirect(back("error", "You cannot disable your own account."));

  const nextActive = !target.active;
  if (!nextActive && target.role === "ADMIN" && target.active && countWeekliesAdmins() <= 1) {
    redirect(back("error", "There must be at least one active administrator."));
  }

  setWeekliesUserActive(userId, nextActive);
  revalidatePath("/weeklies/users");
  redirect(back("ok", `${target.username} ${nextActive ? "enabled" : "disabled"}.`));
}
