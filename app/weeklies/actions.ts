"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { destroyArkeSession, getArkeUser } from "@/lib/arke/auth";
import { setArkeCheck } from "@/lib/arke/progress";
import { countArkeTabs, createArkeTab, getArkeTab } from "@/lib/arke/tabs";

export async function logoutArkeAction(): Promise<void> {
  await destroyArkeSession();
  redirect("/weeklies/login");
}

export async function toggleArkeAction(
  tabId: number,
  itemKey: string,
  checked: boolean,
): Promise<{ ok: boolean }> {
  const user = await getArkeUser();
  if (!user) return { ok: false };
  if (!getArkeTab(user.id, tabId)) return { ok: false };
  const ok = setArkeCheck(tabId, itemKey, checked);
  if (ok) revalidatePath("/weeklies");
  return { ok };
}

export async function createArkeTabAction(formData: FormData): Promise<void> {
  const user = await getArkeUser();
  if (!user) redirect("/weeklies/login");

  const name = String(formData.get("name") ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);

  if (!name) {
    redirect("/weeklies?error=" + encodeURIComponent("Informe um nome para a nova aba."));
  }
  if (countArkeTabs(user.id) >= 30) {
    redirect("/weeklies?error=" + encodeURIComponent("Limite de 30 abas por conta atingido."));
  }

  let tabId: number;
  try {
    tabId = createArkeTab(user.id, name);
  } catch (error) {
    const duplicate = error instanceof Error && error.message.includes("UNIQUE");
    redirect(
      "/weeklies?error=" + encodeURIComponent(duplicate ? "Você já tem uma aba com esse nome." : "Não foi possível criar a aba."),
    );
  }

  revalidatePath("/weeklies");
  redirect(`/weeklies?tab=${tabId}`);
}
