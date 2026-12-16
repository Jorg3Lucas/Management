"use server";

import { redirect } from "next/navigation";
import { createWeekliesSession, verifyWeekliesCredentials } from "@/lib/weeklies/auth";

export async function loginWeekliesAction(formData: FormData): Promise<void> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    redirect("/weeklies/login?error=" + encodeURIComponent("Informe usuário e senha."));
  }

  const user = verifyWeekliesCredentials(username, password);
  if (!user) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    redirect("/weeklies/login?error=" + encodeURIComponent("Usuário ou senha inválidos."));
  }

  await createWeekliesSession(user.id);
  redirect("/weeklies");
}
