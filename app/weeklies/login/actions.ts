"use server";

import { redirect } from "next/navigation";
import { createWeekliesSession, verifyWeekliesCredentials } from "@/lib/weeklies/auth";

export async function loginWeekliesAction(formData: FormData): Promise<void> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    redirect("/weeklies/login?error=" + encodeURIComponent("Enter username and password."));
  }

  const user = verifyWeekliesCredentials(username, password);
  if (!user) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    redirect("/weeklies/login?error=" + encodeURIComponent("Invalid username or password."));
  }

  await createWeekliesSession(user.id);
  redirect("/weeklies");
}
