"use server";

import { revalidatePath } from "next/cache";
import { canEditServer, requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { saveSlotMembers } from "@/lib/world-boss-distribution";

export type SaveSlotResult =
  | { ok: true; members: string[] }
  | { ok: false; error: string };

/** Salva até 3 membros de um mapa do World Boss no servidor escolhido. */
export async function saveSlotMembersAction(
  serverId: number,
  slotKey: string,
  members: string[],
): Promise<SaveSlotResult> {
  const user = await requireUser();
  const { t } = await getT();

  if (!Number.isInteger(serverId) || serverId <= 0 || !canEditServer(user, serverId)) {
    return { ok: false, error: t("boss.slotError") };
  }

  if (!Array.isArray(members)) {
    return { ok: false, error: t("boss.slotError") };
  }

  const saved = saveSlotMembers(
    serverId,
    slotKey,
    members.filter((member): member is string => typeof member === "string"),
  );

  if (!saved) {
    return { ok: false, error: t("boss.slotError") };
  }

  revalidatePath("/world-boss/distribution");
  return { ok: true, members: saved };
}
