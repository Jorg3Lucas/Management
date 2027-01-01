"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canEditServer, requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getT } from "@/lib/i18n";
import { getServerById } from "@/lib/queries";
import { addCastleResourceEntry, CASTLE_RESOURCE_LABEL_MAX } from "@/lib/castle-resources";
import { castleMonthStart, castleMonthTitle } from "@/lib/castle-prizes";
import {
  addAlliedSalaryMembers,
  addSalaryEntry,
  addSalaryMembers,
  attachSalaryCastleEntry,
  createSalaryPeriod,
  deleteSalaryEntry,
  deleteSalaryPeriod,
  getSalaryEntry,
  getSalaryPeriod,
  isSalaryCostSource,
  isSalaryTier,
  normalizeSalaryVote,
  recalculateSalaryMemberTiers,
  removeSalaryMember,
  SALARY_TIERS,
  SALARY_VALES,
  setSalaryProductionSlot,
  setSalaryTier,
  toggleSalaryMemberPaid,
  updateSalaryMember,
  type SalaryPeriodRow,
} from "@/lib/salaries";
import { emitMemberUpdate } from "@/lib/salary-realtime";
import { revokeSalaryBotToken, rotateSalaryBotToken } from "@/lib/salary-tokens";
import type { SessionUser } from "@/lib/types";

function back(path: string, kind: "ok" | "error", message: string): string {
  return `${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(message)}`;
}

function safePath(value: FormDataEntryValue | null, fallback: string): string {
  const path = typeof value === "string" ? value : "";
  return path.startsWith("/") && !path.startsWith("//") ? path : fallback;
}

function cleanText(value: FormDataEntryValue | null, max: number): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Valores da planilha vêm com pontos de milhar: "285.300.000" → 285300000. */
function parseAmount(value: FormDataEntryValue | null): number | null {
  const digits = String(value ?? "").replace(/[^\d]/g, "");
  if (!digits) return null;
  const amount = Number(digits);
  if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000_000_000) return null;
  return amount;
}

function parseWeight(value: FormDataEntryValue | null): number | null {
  const normalized = String(value ?? "").replace(",", ".").trim();
  if (!normalized) return null;
  const weight = Number(normalized);
  if (!Number.isFinite(weight) || weight < 0 || weight > 100) return null;
  return Math.round(weight * 100) / 100;
}

function periodPath(period: Pick<SalaryPeriodRow, "id" | "server_id">): string {
  const server = getServerById(period.server_id);
  return `/salaries?server=${server?.code ?? ""}&period=${period.id}`;
}

/** Carrega a semana e garante que o usuário administra o servidor dela. */
async function requirePeriod(user: SessionUser, periodId: number, path: string): Promise<SalaryPeriodRow> {
  const period = getSalaryPeriod(periodId);
  if (!period) redirect(back(path, "error", "Semana não encontrada."));
  if (!canEditServer(user, period.server_id)) {
    redirect(back(path, "error", "Apenas quem administra o servidor pode mexer nos salários."));
  }
  return period;
}

export async function createSalaryPeriodAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const serverId = Number(formData.get("serverId"));
  const redirectTo = safePath(formData.get("redirectTo"), "/salaries");
  const server = getServerById(serverId);

  if (!server || !canEditServer(user, serverId)) {
    redirect(back(redirectTo, "error", "Servidor inválido ou sem permissão para administrá-lo."));
  }

  const label = cleanText(formData.get("label"), 40) || null;
  const startsOn = String(formData.get("startsOn") ?? "").trim();
  const endsOn = String(formData.get("endsOn") ?? "").trim();
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (!datePattern.test(startsOn) || !datePattern.test(endsOn)) {
    redirect(back(redirectTo, "error", "Informe o início e o fim da semana."));
  }
  if (endsOn < startsOn) redirect(back(redirectTo, "error", "O fim precisa ser depois do início."));

  let periodId: number;
  try {
    periodId = createSalaryPeriod({ serverId, label, startsOn, endsOn, userId: user.id });
  } catch (error) {
    const duplicate = error instanceof Error && error.message.includes("UNIQUE");
    redirect(
      back(redirectTo, "error", duplicate ? "Já existe uma semana começando nesse dia." : "Não foi possível criar a semana."),
    );
  }

  // A semana já nasce com o elenco dos clãs aliados; o admin só marca as presenças.
  const added = addAlliedSalaryMembers(periodId, serverId);

  logAudit({
    user,
    action: "salary.period",
    entity: "salary_period",
    entityId: periodId,
    serverId,
    detail: `${server.label}: semana ${startsOn} a ${endsOn} (${added} membro(s) aliados no elenco)`,
  });

  revalidatePath("/salaries");
  const { m } = await getT();
  redirect(
    `/salaries?server=${server.code}&period=${periodId}&ok=${encodeURIComponent(
      added > 0
        ? m("Semana criada com {count} jogadores dos clãs aliados no elenco.", { count: added })
        : m("Semana criada. Nenhum jogador aliado encontrado para o elenco."),
    )}`,
  );
}

export async function deleteSalaryPeriodAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const periodId = Number(formData.get("periodId"));
  const redirectTo = safePath(formData.get("redirectTo"), "/salaries");
  const period = await requirePeriod(user, periodId, redirectTo);
  const server = getServerById(period.server_id);

  deleteSalaryPeriod(period.id);

  logAudit({
    user,
    action: "salary.period.delete",
    entity: "salary_period",
    entityId: period.id,
    serverId: period.server_id,
    detail: `Semana ${period.starts_on} a ${period.ends_on} removida`,
  });

  revalidatePath("/salaries");
  revalidatePath("/castle-resources");
  redirect(
    back(
      `/salaries?server=${server?.code ?? ""}`,
      "ok",
      "Semana removida com produção, custos e elenco.",
    ),
  );
}

export async function addSalaryEntryAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const periodId = Number(formData.get("periodId"));
  const period = await requirePeriod(
    user,
    periodId,
    safePath(formData.get("redirectTo"), "/salaries"),
  );

  const kind = String(formData.get("kind") ?? "");
  if (kind !== "fixed") {
    redirect(back(periodPath(period), "error", "Produção vai nos três espaços de vale; aqui entram só custos."));
  }

  const name = cleanText(formData.get("name"), 60);
  const amount = parseAmount(formData.get("amount"));
  if (!name) redirect(back(periodPath(period), "error", "Informe o nome do lançamento."));
  if (amount === null) redirect(back(periodPath(period), "error", "Informe um valor válido."));

  // Custo do vale desconta da produção; custo do castelo é pago por hora e não desconta.
  const sourceRaw = String(formData.get("source") ?? "vale");
  if (!isSalaryCostSource(sourceRaw)) {
    redirect(back(periodPath(period), "error", "Origem do custo inválida."));
  }

  const entryId = addSalaryEntry({ periodId: period.id, kind, name, amount, source: sourceRaw });

  // Custo pago pelo castelo sai do ouro do castelo: entra sozinho no livro do mês
  // da gestão do castelo, já vinculado ao lançamento da semana.
  let castleEntryId: number | null = null;
  if (sourceRaw === "castle") {
    const monthStart = castleMonthStart(period.starts_on);
    const label = `Custo do castelo: ${name} · semana ${period.starts_on} a ${period.ends_on}`.slice(
      0,
      CASTLE_RESOURCE_LABEL_MAX,
    );
    const mirrored = addCastleResourceEntry({
      serverId: period.server_id,
      monthStart,
      userId: user.id,
      label,
      darksteel: 0,
      gold: amount,
    });
    if (mirrored.ok) {
      castleEntryId = mirrored.id;
      attachSalaryCastleEntry(entryId, mirrored.id);
    }
  }

  logAudit({
    user,
    action: "salary.entry",
    entity: "salary_entry",
    entityId: entryId,
    serverId: period.server_id,
    detail: `Custo fixo (${sourceRaw === "castle" ? "castelo" : "vale"}): ${name} ${amount}${
      castleEntryId ? ` · lançamento #${castleEntryId} na gestão do castelo` : ""
    }`,
  });

  revalidatePath("/salaries");
  revalidatePath("/castle-resources");
  const { m } = await getT();
  redirect(
    back(
      periodPath(period),
      "ok",
      castleEntryId
        ? m("Custo lançado: {name}. Registrado também na gestão do castelo.", { name })
        : m("Custo lançado: {name}.", { name }),
    ),
  );
}

export async function setSalaryProductionSlotAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const periodId = Number(formData.get("periodId"));
  const period = await requirePeriod(
    user,
    periodId,
    safePath(formData.get("redirectTo"), "/salaries"),
  );

  const slot = Number(formData.get("slot"));
  const vale = SALARY_VALES.find((entry) => entry.slot === slot);
  if (!vale) redirect(back(periodPath(period), "error", "Vale inválido."));

  const clear = formData.get("clear") === "1";
  // A origem do vale é fixa (Redmoon, Snake, Bicheon); só o valor é lançado.
  const name = vale.label;
  const amount = parseAmount(formData.get("amount"));

  if (clear) {
    setSalaryProductionSlot({ periodId: period.id, slot: vale.slot, name: "", amount: null });
    logAudit({
      user,
      action: "salary.entry.delete",
      entity: "salary_period",
      entityId: period.id,
      serverId: period.server_id,
      detail: `${vale.label} limpo`,
    });
    revalidatePath("/salaries");
    const { m } = await getT();
    redirect(back(periodPath(period), "ok", m("{vale} limpo.", { vale: vale.label })));
  }

  const { m } = await getT();
  if (amount === null) {
    redirect(back(periodPath(period), "error", m("Informe o valor do {vale}.", { vale: vale.label })));
  }

  setSalaryProductionSlot({ periodId: period.id, slot: vale.slot, name, amount });

  logAudit({
    user,
    action: "salary.entry",
    entity: "salary_period",
    entityId: period.id,
    serverId: period.server_id,
    detail: `${vale.label}: ${amount}`,
  });

  revalidatePath("/salaries");
  redirect(back(periodPath(period), "ok", m("{vale} salvo.", { vale: vale.label })));
}

export async function deleteSalaryEntryAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const entryId = Number(formData.get("entryId"));
  const entry = getSalaryEntry(entryId);
  const redirectTo = safePath(formData.get("redirectTo"), "/salaries");

  if (!entry) redirect(back(redirectTo, "error", "Lançamento não encontrado."));
  const period = await requirePeriod(user, entry.period_id, redirectTo);

  deleteSalaryEntry(entry.id);

  logAudit({
    user,
    action: "salary.entry.delete",
    entity: "salary_entry",
    entityId: entry.id,
    serverId: period.server_id,
    detail: `${entry.name} (${entry.amount}) removido`,
  });

  revalidatePath("/salaries");
  if (entry.source === "castle") revalidatePath("/castle-resources");
  const { m } = await getT();
  redirect(back(periodPath(period), "ok", m("Lançamento removido: {name}.", { name: entry.name })));
}

export async function addSalaryMembersAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const periodId = Number(formData.get("periodId"));
  const period = await requirePeriod(
    user,
    periodId,
    safePath(formData.get("redirectTo"), "/salaries"),
  );

  const characterIds = formData
    .getAll("characterIds")
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value > 0);

  if (characterIds.length === 0) redirect(back(periodPath(period), "error", "Selecione ao menos um jogador."));

  const added = addSalaryMembers(period.id, period.server_id, characterIds);

  logAudit({
    user,
    action: "salary.member",
    entity: "salary_period",
    entityId: period.id,
    serverId: period.server_id,
    detail: `${added} membro(s) adicionado(s) ao elenco da semana`,
  });

  revalidatePath("/salaries");
  const { m } = await getT();
  redirect(
    back(
      periodPath(period),
      added > 0 ? "ok" : "error",
      added > 0
        ? m("Jogadores adicionados ao elenco: {count}.", { count: added })
        : m("Nenhum jogador novo para adicionar."),
    ),
  );
}

export async function addAlliedSalaryMembersAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const periodId = Number(formData.get("periodId"));
  const period = await requirePeriod(
    user,
    periodId,
    safePath(formData.get("redirectTo"), "/salaries"),
  );

  const added = addAlliedSalaryMembers(period.id, period.server_id);

  logAudit({
    user,
    action: "salary.member",
    entity: "salary_period",
    entityId: period.id,
    serverId: period.server_id,
    detail: `${added} membro(s) aliados adicionados ao elenco da semana`,
  });

  revalidatePath("/salaries");
  const { m } = await getT();
  redirect(
    back(
      periodPath(period),
      added > 0 ? "ok" : "error",
      added > 0
        ? m("Aliados adicionados ao elenco: {count}.", { count: added })
        : m("Todos os aliados já estão no elenco."),
    ),
  );
}

export async function updateSalaryMemberAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const periodId = Number(formData.get("periodId"));
  const characterId = Number(formData.get("characterId"));
  // Volta para a mesma visão da tabela (ordenação e filtros), não só para a semana.
  const redirectTo = safePath(formData.get("redirectTo"), "/salaries");
  const period = await requirePeriod(user, periodId, redirectTo);

  const tierRaw = String(formData.get("tier") ?? "");
  if (!isSalaryTier(tierRaw)) redirect(back(redirectTo, "error", "Coeficiente inválido."));

  // A tela informa a penalidade; guardamos quanto sobra do salário (100 − penalidade).
  const penaltyRaw = Number(formData.get("penaltyPercent") ?? 0);
  if (!Number.isFinite(penaltyRaw)) redirect(back(redirectTo, "error", "Percentual inválido."));
  const penaltyPercent = Math.max(0, Math.min(100, Math.round(penaltyRaw)));
  const sharePercent = 100 - penaltyPercent;

  const yellowRaw = formData.get("yellowPercent");
  const purpleRaw = formData.get("purplePercent");
  const yellowPercent = yellowRaw === null ? 0 : Number(yellowRaw);
  const purplePercent = purpleRaw === null ? 0 : Number(purpleRaw);
  const vote = normalizeSalaryVote(yellowPercent, purplePercent);
  if (!vote.ok) {
    redirect(back(redirectTo, "error", "Percentuais inválidos: escolha 0/25/50/75/100 e a soma não pode passar de 100%."));
  }

  const attendedHeist = formData.get("attendedHeist") === "1";
  const attendedAltar = formData.get("attendedAltar") === "1";
  const attendedVale = formData.get("attendedVale") === "1";
  const attendedCount = [attendedHeist, attendedAltar, attendedVale].filter(Boolean).length;

  const updated = updateSalaryMember({
    periodId: period.id,
    characterId,
    tier: tierRaw,
    sharePercent,
    attendedHeist,
    attendedAltar,
    attendedVale,
    yellowPercent: vote.yellowPercent,
    purplePercent: vote.purplePercent,
  });

  if (!updated) redirect(back(redirectTo, "error", "Jogador não está no elenco desta semana."));

  emitMemberUpdate(period.id, characterId);

  logAudit({
    user,
    action: "salary.member.update",
    entity: "salary_period",
    entityId: period.id,
    serverId: period.server_id,
    detail: `Personagem ${characterId}: ${tierRaw}, penalidade ${penaltyPercent}%, presenças ${attendedCount}/3, amarela ${vote.yellowPercent}% + roxa ${vote.purplePercent}% + darksteel ${vote.dsPercent}%`,
  });

  revalidatePath("/salaries");
  redirect(back(redirectTo, "ok", "Pagamento do jogador atualizado."));
}

/** Marca (ou desmarca) o pagamento de um membro do elenco. */
export async function toggleSalaryPaidAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const periodId = Number(formData.get("periodId"));
  const characterId = Number(formData.get("characterId"));
  // Marcar pago não pode custar a ordenação nem os filtros ativos da tabela.
  const redirectTo = safePath(formData.get("redirectTo"), "/salaries");
  const period = await requirePeriod(user, periodId, redirectTo);

  const paid = toggleSalaryMemberPaid(period.id, characterId);
  if (paid === null) redirect(back(redirectTo, "error", "Jogador não está no elenco desta semana."));

  logAudit({
    user,
    action: paid ? "salary.member.paid" : "salary.member.unpaid",
    entity: "salary_period",
    entityId: period.id,
    serverId: period.server_id,
    detail: `Personagem ${characterId}: pagamento ${paid ? "marcado como pago" : "marcado como pendente"}`,
  });

  revalidatePath("/salaries");
  const { m } = await getT();
  redirect(
    back(
      redirectTo,
      "ok",
      paid ? m("Pagamento do jogador marcado como pago.") : m("Pagamento do jogador marcado como pendente."),
    ),
  );
}

export async function removeSalaryMemberAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const periodId = Number(formData.get("periodId"));
  const characterId = Number(formData.get("characterId"));
  const redirectTo = safePath(formData.get("redirectTo"), "/salaries");
  const period = await requirePeriod(user, periodId, redirectTo);

  removeSalaryMember(period.id, characterId);

  logAudit({
    user,
    action: "salary.member.remove",
    entity: "salary_period",
    entityId: period.id,
    serverId: period.server_id,
    detail: `Personagem ${characterId} removido do elenco da semana`,
  });

  revalidatePath("/salaries");
  redirect(back(redirectTo, "ok", "Jogador removido do elenco."));
}

/** Reaplica a faixa de cada membro do elenco pelas faixas de poder do servidor. */
export async function recalculateSalaryTiersAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const periodId = Number(formData.get("periodId"));
  const redirectTo = safePath(formData.get("redirectTo"), "/salaries");
  const period = await requirePeriod(user, periodId, redirectTo);

  const result = recalculateSalaryMemberTiers(period.id, period.server_id);

  logAudit({
    user,
    action: "salary.member.tiers",
    entity: "salary_period",
    entityId: period.id,
    serverId: period.server_id,
    detail: `${result.changed} de ${result.total} membro(s) com faixa ajustada pelo poder`,
  });

  revalidatePath("/salaries");
  const { m } = await getT();
  redirect(
    back(
      redirectTo,
      "ok",
      result.changed > 0
        ? m("Coeficientes recalculados pelo poder: {changed} de {total} jogador(es) ajustado(s).", {
            changed: result.changed,
            total: result.total,
          })
        : m("Todos os coeficientes já estavam de acordo com o poder: {total} jogador(es) conferido(s).", {
            total: result.total,
          }),
    ),
  );
}

export async function setSalaryWeightsAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const serverId = Number(formData.get("serverId"));
  const redirectTo = safePath(formData.get("redirectTo"), "/salaries");
  const server = getServerById(serverId);

  if (!server || !canEditServer(user, serverId)) {
    redirect(back(redirectTo, "error", "Servidor inválido ou sem permissão para administrá-lo."));
  }

  const settings: { tier: (typeof SALARY_TIERS)[number]; weight: number; minPower: number }[] = [];
  for (const tier of SALARY_TIERS) {
    const weight = parseWeight(formData.get(`weight_${tier}`));
    const { m } = await getT();
    if (weight === null) {
      redirect(back(redirectTo, "error", m("Coeficiente da faixa {tier} inválido.", { tier })));
    }

    const minPower = parseAmount(formData.get(`power_${tier}`));
    if (minPower === null) {
      redirect(back(redirectTo, "error", m("Poder mínimo da faixa {tier} inválido.", { tier })));
    }

    settings.push({ tier, weight, minPower });
  }

  for (const entry of settings) setSalaryTier(serverId, entry.tier, entry.weight, entry.minPower);

  logAudit({
    user,
    action: "salary.weights",
    entity: "server",
    entityId: serverId,
    serverId,
    detail: settings.map((entry) => `${entry.tier}=×${entry.weight}/poder ${entry.minPower}`).join(", "),
  });

  revalidatePath("/salaries");
  redirect(back(redirectTo, "ok", "Coeficientes e poderes mínimos atualizados."));
}

/** Gera (ou troca) o token que a cópia do bot deste servidor usa no painel. */
export async function generateSalaryBotTokenAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const serverId = Number(formData.get("serverId"));
  const redirectTo = safePath(formData.get("redirectTo"), "/salaries");
  const server = getServerById(serverId);

  if (!server || !canEditServer(user, serverId)) {
    redirect(back(redirectTo, "error", "Servidor inválido ou sem permissão para administrá-lo."));
  }

  rotateSalaryBotToken(serverId, user.id);

  logAudit({
    user,
    action: "salary.bot_token",
    entity: "server",
    entityId: serverId,
    serverId,
    detail: `${server.label}: token do bot gerado (o anterior foi invalidado)`,
  });

  revalidatePath("/salaries");
  const { m } = await getT();
  redirect(
    back(
      redirectTo,
      "ok",
      m("Token do bot gerado. Copie e coloque em SALARY_BRIDGE_TOKEN no .env do bot."),
    ),
  );
}

/** Revoga o token do bot deste servidor (o bot para de mandar eventos até gerar outro). */
export async function revokeSalaryBotTokenAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const serverId = Number(formData.get("serverId"));
  const redirectTo = safePath(formData.get("redirectTo"), "/salaries");
  const server = getServerById(serverId);

  if (!server || !canEditServer(user, serverId)) {
    redirect(back(redirectTo, "error", "Servidor inválido ou sem permissão para administrá-lo."));
  }

  revokeSalaryBotToken(serverId);

  logAudit({
    user,
    action: "salary.bot_token.revoke",
    entity: "server",
    entityId: serverId,
    serverId,
    detail: `${server.label}: token do bot revogado`,
  });

  revalidatePath("/salaries");
  const { m } = await getT();
  redirect(back(redirectTo, "ok", m("Token do bot revogado.")));
}
