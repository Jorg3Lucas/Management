"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  countArkeAdmins,
  createArkeUser,
  getArkeUserById,
  requireArkeAdmin,
  resetArkePassword,
  setArkeUserActive,
  type ArkeRole,
} from "@/lib/arke/auth";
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

export async function createArkeUserAction(formData: FormData): Promise<void> {
  await requireArkeAdmin();

  const username = cleanText(formData.get("username"), 32).toLowerCase();
  const displayName = cleanText(formData.get("displayName"), 60);
  const password = String(formData.get("password") ?? "");
  const role: ArkeRole = formData.get("role") === "ADMIN" ? "ADMIN" : "MEMBER";

  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    redirect(back("error", "Usuário deve ter de 3 a 32 caracteres: letras, números, ponto, hífen ou _."));
  }
  if (!displayName) redirect(back("error", "Informe o nome de exibição."));
  const passwordError = validatePassword(password);
  if (passwordError) redirect(back("error", passwordError));

  try {
    createArkeUser({ username, displayName, password, role });
  } catch (error) {
    const duplicate = error instanceof Error && error.message.includes("UNIQUE");
    redirect(back("error", duplicate ? "Esse usuário já existe." : "Não foi possível criar a conta."));
  }

  revalidatePath("/weeklies/users");
  redirect(back("ok", `Conta ${username} criada.`));
}

export async function resetArkePasswordAction(formData: FormData): Promise<void> {
  const admin = await requireArkeAdmin();
  const userId = Number(formData.get("userId"));
  const password = String(formData.get("password") ?? "");
  const target = getArkeUserById(userId);

  if (!target) redirect(back("error", "Conta não encontrada."));
  const passwordError = validatePassword(password);
  if (passwordError) redirect(back("error", passwordError));

  if (target.id === admin.id) {
    // A própria senha é trocada em Minha conta, onde a sessão atual é preservada.
    redirect(back("error", "Para trocar a sua própria senha, use Minha conta."));
  }

  resetArkePassword(userId, password);
  revalidatePath("/weeklies/users");
  redirect(back("ok", `Senha de ${target.username} redefinida.`));
}

export async function toggleArkeUserActiveAction(formData: FormData): Promise<void> {
  const admin = await requireArkeAdmin();
  const userId = Number(formData.get("userId"));
  const target = getArkeUserById(userId);

  if (!target) redirect(back("error", "Conta não encontrada."));
  if (target.id === admin.id) redirect(back("error", "Você não pode desativar a própria conta."));

  const nextActive = !target.active;
  if (!nextActive && target.role === "ADMIN" && target.active && countArkeAdmins() <= 1) {
    redirect(back("error", "Precisa existir pelo menos um administrador ativo."));
  }

  setArkeUserActive(userId, nextActive);
  revalidatePath("/weeklies/users");
  redirect(back("ok", `${target.username} ${nextActive ? "ativado" : "desativado"}.`));
}
