"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { destroyWeekliesSession, getWeekliesUser } from "@/lib/weeklies/auth";
import { setWeekliesCheck } from "@/lib/weeklies/progress";
import { countWeekliesTabs, createWeekliesTab, getWeekliesTab } from "@/lib/weeklies/tabs";

export async function logoutWeekliesAction(): Promise<void> {
  await destroyWeekliesSession();
  redirect("/weeklies/login");
}

export async function toggleWeekliesAction(
  tabId: number,
  itemKey: string,
  checked: boolean,
): Promise<{ ok: boolean }> {
  const user = await getWeekliesUser();
  if (!user) return { ok: false };
  if (!getWeekliesTab(user.id, tabId)) return { ok: false };
  const ok = setWeekliesCheck(tabId, itemKey, checked);
  if (ok) revalidatePath("/weeklies");
  return { ok };
}

export async function createWeekliesTabAction(formData: FormData): Promise<void> {
  const user = await getWeekliesUser();
  if (!user) redirect("/weeklies/login");

  const name = String(formData.get("name") ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);

  if (!name) {
    redirect("/weeklies?error=" + encodeURIComponent("Informe um nome para a nova aba."));
  }
  if (countWeekliesTabs(user.id) >= 30) {
    redirect("/weeklies?error=" + encodeURIComponent("Limite de 30 abas por conta atingido."));
  }

  let tabId: number;
  try {
    tabId = createWeekliesTab(user.id, name);
  } catch (error) {
    const duplicate = error instanceof Error && error.message.includes("UNIQUE");
    redirect(
      "/weeklies?error=" + encodeURIComponent(duplicate ? "Você já tem uma aba com esse nome." : "Não foi possível criar a aba."),
    );
  }

  revalidatePath("/weeklies");
  redirect(`/weeklies?tab=${tabId}`);
}
