"use server";

import { redirect } from "next/navigation";
import { createArkeSession, verifyArkeCredentials } from "@/lib/arke/auth";

export async function loginArkeAction(formData: FormData): Promise<void> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    redirect("/weeklies/login?error=" + encodeURIComponent("Informe usuário e senha."));
  }

  const user = verifyArkeCredentials(username, password);
  if (!user) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    redirect("/weeklies/login?error=" + encodeURIComponent("Usuário ou senha inválidos."));
  }

  await createArkeSession(user.id);
  redirect("/weeklies");
}
