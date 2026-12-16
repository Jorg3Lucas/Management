"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  changeOwnWeekliesPassword,
  requireWeekliesUser,
  verifyWeekliesUserPassword,
} from "@/lib/weeklies/auth";
import { validatePassword } from "@/lib/password";

function back(kind: "ok" | "error", message: string): string {
  return `/weeklies/account?${kind}=${encodeURIComponent(message)}`;
}

export async function changeWeekliesPasswordAction(formData: FormData): Promise<void> {
  const user = await requireWeekliesUser();
  const current = String(formData.get("currentPassword") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  if (!current || !password || !confirm) redirect(back("error", "Fill in all fields."));
  if (!verifyWeekliesUserPassword(user.id, current)) redirect(back("error", "Current password is incorrect."));
  if (password !== confirm) redirect(back("error", "Passwords do not match."));
  if (password === current) redirect(back("error", "The new password must be different from the current one."));

  const passwordError = validatePassword(password);
  if (passwordError) redirect(back("error", passwordError));

  await changeOwnWeekliesPassword(user.id, password);
  revalidatePath("/weeklies/account");
  redirect(back("ok", "Password changed."));
}
