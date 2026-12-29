/**
 * Mapas do World Boss: estrutura fixa do jogo usada só como referência de
 * distribuição. Nenhum jogador é cadastrado aqui — as células ficam vazias
 * para o time montar a escalação.
 */

import type { MessageKey } from "@/lib/i18n/pt";

/** Limite de membros por mapa/horário. */
export const MAX_SLOT_MEMBERS = 3;

export type WorldBossPeriod = "dawn" | "night";

export type WorldBossMapBoss = {
  name: string;
  /** Baús por horário em cada mapa (labirintos do primeiro bloco). */
  chests?: number;
};

export type WorldBossMapGroup = {
  key: string;
  titleKey: MessageKey;
  bosses: WorldBossMapBoss[];
};

/** Mapas da manhã e da noite: labirintos e vales, como na planilha do time. */
export const WORLD_BOSS_MAP_GROUPS: WorldBossMapGroup[] = [
  {
    key: "list-1",
    titleKey: "boss.mapsLabyrinths",
    bosses: [
      { name: "Bicheon", chests: 12 },
      { name: "Demon Bull", chests: 12 },
      { name: "Snake", chests: 14 },
      { name: "Abandoned Mine", chests: 14 },
      { name: "Heavens Way", chests: 16 },
      { name: "Redmoon", chests: 16 },
      { name: "Phantasia", chests: 16 },
      { name: "Rockcut", chests: 18 },
      { name: "Sabuk", chests: 18 },
      { name: "Nine Dragon", chests: 18 },
    ],
  },
  {
    key: "list-2",
    titleKey: "boss.mapsValleys",
    bosses: [
      { name: "Bicheon", chests: 12 },
      { name: "Snake", chests: 14 },
      { name: "Redmoon", chests: 16 },
      { name: "Phantasia", chests: 16 },
      { name: "Sagitarion", chests: 18 },
    ],
  },
];

/** Bosses livres: quem está fora do cronograma entra neles. */
export const WORLD_BOSS_FFA_BOSSES = ["Krukan", "Utukan", "Nerkan", "Turkan", "Hellbar", "Ragnos"];

export type PurgatoryTime = {
  at: string;
  power?: string;
};

export type PurgatoryFloor = {
  key: string;
  label: string;
  power: string;
  times?: PurgatoryTime[];
};

export const PURGATORY_FLOORS: PurgatoryFloor[] = [
  { key: "1f-4f", label: "Purgatory 1F–4F", power: "400K" },
  { key: "5f", label: "Purgatory 5F", power: "500K" },
  { key: "6f", label: "Purgatory 6F", power: "650K" },
  {
    key: "7f",
    label: "Purgatory 7F",
    power: "650K",
    times: [
      { at: "06:00", power: "700K+" },
      { at: "12:00" },
      { at: "18:00" },
      { at: "00:00", power: "700K+" },
    ],
  },
];

export type WorldBossLayer = {
  key: string;
  label: string;
  columns: number;
  /** Baús por horário em cada mapa do Mirage. */
  chests: number;
  channels: string[];
};

/* ---------- Identificadores de mapa (chave usada para salvar a escalação) ---------- */

export function mapBossKey(groupKey: string, bossIndex: number, period: WorldBossPeriod): string {
  return `${groupKey}:${bossIndex}:${period}`;
}

export function mirageSlotKey(layerKey: string, channel: string): string {
  return `${layerKey}:${channel}`;
}

/** Baús por chave de slot nos mapas com repartição (FFA e Purgatory não têm). */
export function worldBossSlotChests(): Map<string, number> {
  const map = new Map<string, number>();
  for (const group of WORLD_BOSS_MAP_GROUPS) {
    group.bosses.forEach((boss, index) => {
      if (!boss.chests) return;
      for (const period of ["dawn", "night"] as const) {
        map.set(mapBossKey(group.key, index, period), boss.chests);
      }
    });
  }
  for (const layer of WORLD_BOSS_LAYERS) {
    for (const channel of layer.channels) {
      map.set(mirageSlotKey(layer.key, channel), layer.chests);
    }
  }
  return map;
}

export type WorldBossMemberChests = {
  name: string;
  /** Soma dos baús de todos os slots em que o membro está escalado. */
  chests: number;
  /** Quantos slots do servidor têm este membro. */
  maps: number;
};

/**
 * Soma os baús que cada membro recebe nos slots em que está escalado, pela
 * mesma divisão mostrada no editor. Ordena do maior para o menor total.
 */
export function summarizeMemberChests(assignments: Map<string, string[]>): WorldBossMemberChests[] {
  const chestsBySlot = worldBossSlotChests();
  const totals = new Map<string, WorldBossMemberChests>();
  for (const [slotKey, members] of assignments) {
    if (!members.length) continue;
    const shares = splitChests(chestsBySlot.get(slotKey) ?? 0, members.length);
    members.forEach((member, index) => {
      const key = member.toLowerCase();
      let entry = totals.get(key);
      if (!entry) {
        entry = { name: member, chests: 0, maps: 0 };
        totals.set(key, entry);
      }
      entry.chests += shares[index] ?? 0;
      entry.maps += 1;
    });
  }
  return [...totals.values()].sort((a, b) => b.chests - a.chests || a.name.localeCompare(b.name));
}

/**
 * Divide os baús do mapa entre os membros escalados. A sobra vai para os
 * primeiros, então a soma dos valores é sempre o total de baús.
 */
export function splitChests(chests: number, members: number): number[] {
  if (members <= 0 || chests <= 0) return [];
  const base = Math.floor(chests / members);
  const rest = chests % members;
  return Array.from({ length: members }, (_, index) => base + (index < rest ? 1 : 0));
}

/** Canais (W) de cada camada, na ordem em que aparecem no quadro. */
export const WORLD_BOSS_LAYERS: WorldBossLayer[] = [
  {
    key: "layer-3",
    label: "Layer 3",
    columns: 4,
    chests: 30,
    channels: ["W1", "W7", "W2", "W3", "W8", "W4", "W5", "W6"],
  },
  {
    key: "layer-1",
    label: "Layer 1",
    columns: 2,
    chests: 30,
    channels: ["W1", "W3", "W2"],
  },
];

/** Todas as chaves válidas: usada para não gravar escalação em mapa inexistente. */
export const WORLD_BOSS_SLOT_KEYS: string[] = [
  ...WORLD_BOSS_MAP_GROUPS.flatMap((group) =>
    group.bosses.flatMap((_, index) => [
      mapBossKey(group.key, index, "dawn"),
      mapBossKey(group.key, index, "night"),
    ]),
  ),
  ...WORLD_BOSS_LAYERS.flatMap((layer) =>
    layer.channels.map((channel) => mirageSlotKey(layer.key, channel)),
  ),
];
