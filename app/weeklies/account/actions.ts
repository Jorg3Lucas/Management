"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  changeOwnArkePassword,
  requireArkeUser,
  verifyArkeUserPassword,
} from "@/lib/arke/auth";
import { validatePassword } from "@/lib/password";

function back(kind: "ok" | "error", message: string): string {
  return `/weeklies/account?${kind}=${encodeURIComponent(message)}`;
}

export async function changeArkePasswordAction(formData: FormData): Promise<void> {
  const user = await requireArkeUser();
  const current = String(formData.get("currentPassword") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  if (!current || !password || !confirm) redirect(back("error", "Preencha todos os campos."));
  if (!verifyArkeUserPassword(user.id, current)) redirect(back("error", "Senha atual incorreta."));
  if (password !== confirm) redirect(back("error", "As senhas não coincidem."));
  if (password === current) redirect(back("error", "A nova senha precisa ser diferente da atual."));

  const passwordError = validatePassword(password);
  if (passwordError) redirect(back("error", passwordError));

  await changeOwnArkePassword(user.id, password);
  revalidatePath("/weeklies/account");
  redirect(back("ok", "Senha alterada."));
}
