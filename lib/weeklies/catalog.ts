export type WeekliesCadence = "daily" | "weekly" | "monthly";

export type WeekliesCheck = {
  key: string;
  label: string;
  cadence: WeekliesCadence;
};

export type WeekliesRow = {
  id: string;
  title: string;
  sub?: string;
  tags?: string[];
  times?: string[];
  checks: WeekliesCheck[];
  /** 0 = segunda ... 6 = domingo, usado só no destaque de "hoje" da agenda. */
  weekday?: number;
};

export type WeekliesGroup = {
  id: string;
  title: string;
  note?: string;
  rows: WeekliesRow[];
};

export type WeekliesSection = {
  id: string;
  title: string;
  subtitle?: string;
  cadence: WeekliesCadence;
  groups: WeekliesGroup[];
};

function check(key: string, label: string, cadence: WeekliesCadence): WeekliesCheck {
  return { key, label, cadence };
}

const weekly = (key: string, label = "Feito") => check(key, label, "weekly");
const monthly = (key: string, label = "Feito") => check(key, label, "monthly");

const dailySchedule: WeekliesSection = {
  id: "schedule",
  title: "My Schedule",
  subtitle: "Rotina da semana — reinicia toda segunda-feira.",
  cadence: "weekly",
  groups: [
    {
      id: "week",
      title: "Agenda diária",
      rows: [
        {
          id: "mon",
          title: "Segunda",
          sub: "Expedition",
          weekday: 0,
          checks: [weekly("schedule.mon", "Feito")],
        },
        {
          id: "tue",
          title: "Terça",
          sub: "Domination / BDV",
          weekday: 1,
          checks: [weekly("schedule.tue", "Feito")],
        },
        {
          id: "wed",
          title: "Quarta",
          sub: "Weekly free bosses",
          weekday: 2,
          checks: [weekly("schedule.wed", "Feito")],
        },
        {
          id: "thu",
          title: "Quinta",
          sub: "Purified Stones",
          weekday: 3,
          checks: [weekly("schedule.thu", "Feito")],
        },
        {
          id: "fri",
          title: "Sexta",
          sub: "Scroll mission",
          weekday: 4,
          checks: [weekly("schedule.fri", "Feito")],
        },
        {
          id: "sat",
          title: "Sábado",
          sub: "Weekly summon",
          weekday: 5,
          checks: [weekly("schedule.sat", "Feito")],
        },
        {
          id: "sun",
          title: "Domingo",
          sub: "Rest of repeatables",
          weekday: 6,
          checks: [weekly("schedule.sun", "Feito")],
        },
      ],
    },
  ],
};

const expeditions: WeekliesSection = {
  id: "expeditions",
  title: "Expeditions",
  subtitle: "Chefes, portais e summons da semana.",
  cadence: "weekly",
  groups: [
    {
      id: "bosses",
      title: "Expedições — chefes",
      note: "Missão, chefe e mobs por linha.",
      rows: [
        ["w1", "W1 · Demon Bull", "W1 demon bull"],
        ["w7", "W7 · Redmoon George", "W7 redmoon george"],
        ["w2", "W2 · Heavens Way", "W2 heavens way"],
        ["w3", "W3 · Rockut Tomb", "W3 rockut tomb"],
        ["roaring", "Roaring", "ROARING"],
        ["hydra", "Hydra Depths", "HYDRA DEPTHS"],
        ["w8", "W8 · ABM", "W8 ABM"],
        ["w4", "W4 · Bladeheavens", "W4 bladeheavens"],
        ["w5", "W5 · Illusion Temple", "W5 illusion temple"],
        ["w6", "W6 · Bicheon Labyrinth", "W6 bicheon laby"],
        ["ndp", "Nine Dragon Palace", "NINE DRAGON PALACE"],
      ].map(([id, title, sub]) => ({
        id,
        title,
        sub,
        checks: [
          weekly(`exp.${id}.mission`, "Missão"),
          weekly(`exp.${id}.boss`, "Boss"),
          weekly(`exp.${id}.mobs`, "Mobs"),
        ],
      })),
    },
    {
      id: "portals",
      title: "Portais",
      note: "Red, Yellow, Green e Summon.",
      rows: [
        ...["SP 7", "SP 8", "SP 9", "SP 10", "SP 11", "SP 12"].map((label, index) => ({
          id: `sp${index + 7}`,
          title: label,
          checks: [
            weekly(`exp.sp${index + 7}.red`, "Red"),
            weekly(`exp.sp${index + 7}.yellow`, "Yellow"),
            weekly(`exp.sp${index + 7}.green`, "Green"),
            weekly(`exp.sp${index + 7}.summon`, "Summon"),
          ],
        })),
        ...["MS10", "MS11", "MS12", "20 TOKENS"].map((label, index) => {
          const id = `ms${index + 10}`;
          return {
            id,
            title: label,
            checks: [
              weekly(`exp.${id}.red`, "Red"),
              weekly(`exp.${id}.yellow`, "Yellow"),
              weekly(`exp.${id}.green`, "Green"),
              weekly(`exp.${id}.summon`, "Summon"),
            ],
          };
        }),
      ],
    },
  ],
};

type KentRow = [
  world: string,
  map: string,
  boss: string,
  times?: string,
  region?: string,
  tier?: string,
];

// Horários completos de spawn (24h, fuso do servidor SA · UTC-3), cruzados com
// mir4bossrespawntimer.netlify.app. Região e camada (T1/T3) vêm da mesma fonte.
const kentRows: KentRow[] = [
  ["wd", "World of Void", "Karark", ""],
  ["W1", "Bullface Forest", "Mata", "00:00 02:00 04:00 06:00 08:00 10:00 12:00 14:00 16:00 18:00 20:00 22:00", "Bicheon", "T3"],
  ["W1", "Demon Bull Temple", "Boltox", "01:00 03:00 05:00 07:00 09:00 11:00 13:00 15:00 17:00 19:00 21:00 23:00", "Bicheon", "T3"],
  ["W1", "Bullface Kings Sanctuary", "Bullface Feind King", "00:00 03:00 06:00 09:00 12:00 15:00 18:00 21:00", "Bicheon", "T3"],
  ["W2", "Seocheon Trading Post", "Ma Wonwi", ""],
  ["W2", "Redmoon Mountain", "Juhui", "02:30 05:30 08:30 11:30 14:30 17:30 20:30 23:30", "Vale da Serpente", "T3"],
  ["W3", "Nefariox Necropolis", "Tom Beast Gyo", "02:30 08:30 14:30 20:30", "Centro Espiritual", "T3"],
  ["W3", "ViperBeast Plain", "Dusk Armado", "01:30 03:30 05:30 07:30 09:30 11:30 13:30 15:30 17:30 19:30 21:30 23:30", "Centro Espiritual", "T3"],
  ["W3", "Rockut Tomb", "Mara", "02:30 05:30 08:30 11:30 14:30 17:30 20:30 23:30", "Centro Espiritual", "T3"],
  ["W3", "Rockut Tomb", "Badoo", "03:30 09:30 15:30 21:30", "Centro Espiritual", "T3"],
  ["W4", "Phantasia Dessert", "Nefariox Zenith", "00:00 02:00 04:00 06:00 08:00 10:00 12:00 14:00 16:00 18:00 20:00 22:00", "Phantasia", "T3"],
  ["W4", "Overlord Sealing Circle", "Kuriliaca", "00:00 03:00 06:00 09:00 12:00 15:00 18:00 21:00", "Phantasia", "T3"],
  ["W5", "Nine Dragon Icefield", "Illusory Dream", ""],
  ["W5", "Great Sabuk Wall", "Faluk", "00:30 03:30 06:30 09:30 12:30 15:30 18:30 21:30", "Sabuk", "T3"],
  ["W5", "Illusion Temple", "Tale Warped Fiend", "01:30 04:30 07:30 10:30 13:30 16:30 19:30 22:30", "Sabuk", "T3"],
  ["W6", "Bicheon Town", "Bicheon Sura", "04:30 10:30 16:30 22:30", "Domínio", "T3"],
  ["W6", "Bicheon Town", "Cheol Mokgang", "00:30 02:30 04:30 06:30 08:30 10:30 12:30 14:30 16:30 18:30 20:30 22:30", "Domínio", "T3"],
  ["W6", "Phantom Woods", "Wuihan", "05:30 11:30 17:30 23:30", "Domínio", "T3"],
  ["W6", "Demoniac Mine Depths", "Hong Yeom", "01:30 03:30 05:30 07:30 09:30 11:30 13:30 15:30 17:30 19:30 21:30 23:30", "Domínio", "T3"],
  ["W6", "Bicheon Labyrinth", "Yeticlops", "00:30 06:30 12:30 18:30", "Domínio", "T3"],
  ["W7", "Taehyuls Garden", "Taehyul", "01:00 03:00 05:00 07:00 09:00 11:00 13:00 15:00 17:00 19:00 21:00 23:00", "Navio da Miragem", "T3"],
  ["W7", "Demoniac Cult Main Hall", "Yuin", "02:00 05:00 08:00 11:00 14:00 17:00 20:00 23:00", "Navio da Miragem", "T3"],
  ["W8", "Whitemaur Sealing Circle", "Revenant Yeo Wihuang", "01:00 05:00 09:00 13:00 17:00 21:00", "Terra do Touro Branco", "T3"],
  ["L1-W1", "Unseon Town", "Jihwa", "02:30 05:30 08:30 11:30 14:30 17:30 20:30 23:30", "Bicheon", "T1"],
  ["L1-W1", "Seven Valleys Mountain", "Yaksha dos Olhos Noturnos", "03:30 09:30 15:30 21:30", "Bicheon", "T1"],
  ["L1-W1", "Seven Valleys Mountain", "Carpace Dusk Armado", "00:30 03:30 06:30 09:30 12:30 15:30 18:30 21:30", "Bicheon", "T1"],
  ["L1-W1", "Roaring Flame Islands", "Bulhu", "04:30 10:30 16:30 22:30", "Bicheon", "T1"],
  ["L2-W2", "Nine Dragon Ice Field", "Guemugwang", "05:30 11:30 17:30 23:30", "Vale da Serpente", "T1"],
  ["L2-W2", "Underground Jail", "Molgrash", "01:30 04:30 07:30 10:30 13:30 16:30 19:30 22:30", "Vale da Serpente", "T1"],
  ["L2-W2", "Underground Jail", "Do Maeongryong", "00:30 06:30 12:30 18:30", "Vale da Serpente", "T1"],
  ["L2-W2", "Nine Dragon Palace", "Wi Gwangyreong", "02:30 05:30 08:30 11:30 14:30 17:30 20:30 23:30", "Vale da Serpente", "T1"],
  ["L1-W3", "Primal Nefariox Ruins", "Krog", "01:30 07:30 13:30 19:30", "Centro Espiritual", "T1"],
  ["L1-W3", "Frozen George", "Talasa", "02:30 05:30 08:30 11:30 14:30 17:30 20:30 23:30", "Centro Espiritual", "T1"],
  ["L1-W3", "Frozen George", "Kelis", "02:30 08:30 14:30 20:30", "Centro Espiritual", "T1"],
  ["L1-W3", "Ancient Ones Old Castle", "Barkas", "03:30 09:30 15:30 21:30", "Centro Espiritual", "T1"],
  ["L1-W3", "Hydra Temple", "Bargan", "04:30 10:30 16:30 22:30", "Centro Espiritual", "T1"],
  ["L1-W3", "Hydra Temple", "Morg", "00:30 03:30 06:30 09:30 12:30 15:30 18:30 21:30", "Centro Espiritual", "T1"],
  ["L1-W3", "Hydra Depths", "Bordo", "05:30 11:30 17:30 23:30", "Centro Espiritual", "T1"],
];

const kentBosses: WeekliesSection = {
  id: "kent",
  title: "Weekly Mission Bosses of Kent",
  subtitle: "Chefes de missão semanais por mapa, região e horário (servidor SA · UTC-3).",
  cadence: "weekly",
  groups: [
    {
      id: "kent",
      title: "Chefes",
      rows: kentRows.map(([world, map, boss, times, region, tier], index) => ({
        id: `kent-${index}`,
        title: boss,
        sub: map,
        tags: [world, ...(tier ? [tier] : []), ...(region ? [region] : [])],
        times: times ? times.split(" ") : undefined,
        checks: [weekly(`kent.${index}`, "Feito")],
      })),
    },
  ],
};

const dungeons: WeekliesSection = {
  id: "dungeons",
  title: "Dungeons & Bosses",
  subtitle: "Domination, Black Dragon Valley, Purgatory e chefes.",
  cadence: "weekly",
  groups: [
    {
      id: "dungeons",
      title: "Dungeons",
      rows: [
        {
          id: "domi",
          title: "DOMI · Scutes",
          sub: "1-2-3-4",
          tags: ["Domi", "1f", "2f", "3f", "4f"],
          checks: [weekly("dungeon.domi", "Feito")],
        },
        {
          id: "bdv-mobs",
          title: "Black Dragon Valley · Mobs",
          sub: "1-2-3-4",
          tags: ["1f", "2f", "3f", "4f"],
          checks: [weekly("dungeon.bdv-mobs", "Feito")],
        },
        {
          id: "bdv-summons",
          title: "Black Dragon Valley · Summons",
          sub: "1-2-3",
          tags: ["1f", "2f", "3f"],
          checks: [weekly("dungeon.bdv-summons", "Feito")],
        },
        {
          id: "purgatory",
          title: "Purgatory · Dragonsteels",
          sub: "1000 mobs",
          tags: ["3f", "4f", "5f", "6f", "7f"],
          checks: [weekly("dungeon.purgatory", "Feito")],
        },
      ],
    },
    {
      id: "field-bosses",
      title: "Chefes de campo",
      rows: [
        { id: "drakazan", title: "Drakazan", checks: [weekly("boss.drakazan")] },
        { id: "krukan-specter", title: "Krukan Specter", checks: [weekly("boss.krukan-specter")] },
        { id: "krukan", title: "Krukan", checks: [weekly("boss.krukan")] },
        { id: "turkan", title: "Turkan", checks: [weekly("boss.turkan")] },
        { id: "nerkan", title: "Nerkan", checks: [weekly("boss.nerkan")] },
        {
          id: "ragnos",
          title: "Ragnos",
          tags: ["SAT", "SUN", "MON", "TUES", "WED", "THURS", "FRI"],
          checks: [weekly("boss.ragnos")],
        },
      ],
    },
  ],
};

type SummonRow = [world: string, map: string, summon: string];

const summonRows: SummonRow[] = [
  ["FIELD", "Phantasia Dessert", "Larva's Heart"],
  ["W8", "Pakua", "Viper"],
  ["W8", "Pakua", "Arahan"],
  ["W8", "ABM", "09:00"],
  ["W8", "ABM", "12:00"],
  ["W8", "ABM", "03:00"],
  ["W2", "Seochone Trading Post", "Jangryang"],
  ["W2", "Redmoon Mountain", "Jangbo"],
  ["W2", "Bullface Fiend King", "Bullface Fiend King"],
  ["W3", "Nefariox Necropolis", "Urunka"],
  ["W3", "Viperbeast Plain", "Kaya"],
  ["W3", "Steelbone Specter", "Steelbone Specter"],
  ["W4", "Sabuk Town", "Nefariox Adamant Zenith"],
  ["W4", "Bladeheaven 1f", "Nefariox Thunderclap Zenith"],
  ["W4", "Bladeheaven 2f", "Divine Draconic Zenith"],
  ["W4", "Dark Blood Monk", "Dark Blood Monk"],
  ["W5", "Nine Dragon Icefield", "Whitemaur Illusion Beast"],
  ["W5", "Illusion Temple", "Overlord Celestial Fiend"],
  ["W5", "Ethershade", "Ethershade"],
  ["W6", "Bicheon Labyrinth", "Hangga"],
  ["W6", "Bicheon Labyrinth", "Jo Gyu"],
  ["W6", "Grand Centipedus", "Grand Centipedus"],
  ["W7", "Redmoon George 2f", "Ghost Wolf"],
  ["W7", "Redmoon George 3f", "Empowered Gorefiend"],
  ["L1-W1", "Seven Valleys Mountain", "Song Gwang"],
  ["L1-W1", "Roaring Flame", "Porung"],
  ["L1-W2", "Nine Dragon Icefield", "Gang muhyeon"],
  ["L1-W2", "Celestial Blood Valley", "Grandor"],
];

const summonMissions: WeekliesSection = {
  id: "summons",
  title: "Weekly Boss Summons",
  subtitle: "Summons semanais e missões de 100 mobs.",
  cadence: "weekly",
  groups: [
    {
      id: "summons",
      title: "Summons",
      rows: summonRows.map(([world, map, summon], index) => ({
        id: `summon-${index}`,
        title: summon,
        sub: map,
        tags: [world],
        checks: [weekly(`summon.${index}`, "Feito")],
      })),
    },
    {
      id: "mobs100",
      title: "Mission boss com 100 mobs mortos",
      rows: [
        ["W2", "Twinway Maze", "Twinway Maze (x2)"],
        ["W3", "Dusk Armado Liar", "Dusk Armado Liar (x2)"],
        ["W5", "Demons Ruin", "Demons Ruin (x2)"],
        ["W6", "Demoniac Mine", "Demoniac Mine (x2) -1"],
        ["W7", "Underground Jail", "Rotten Joduk (x2)"],
        ["L1-W1", "Temple of Fire", "Temple of Fire (x2) -1"],
        ["L1-W2", "Frigid Energy Temple", "Frigid Energy Temple (x2) -1"],
      ].map(([world, map, title], index) => ({
        id: `mobs100-${index}`,
        title,
        sub: map,
        tags: [world],
        checks: [weekly(`mobs100.${index}`, "Feito")],
      })),
    },
  ],
};

const monthlyMission: WeekliesSection = {
  id: "monthly",
  title: "Monthly Mission",
  subtitle: "Redmoon Purgatory e Hydra — reinicia todo mês.",
  cadence: "monthly",
  groups: [
    {
      id: "redmoon",
      title: "Redmoon Purgatory",
      rows: [
        ["1F", "hidden"],
        ["1F", "forbidden"],
        ["2F", "forbidden"],
        ["3F", "forbidden"],
        ["3F", "hidden"],
        ["4F", "forbidden"],
        ["5F", "forbidden"],
        ["6F", "hidden"],
        ["7F", "Helbar"],
      ].map(([floor, tier], index) => ({
        id: `redmoon-${index}`,
        title: `Redmoon Purgatory · ${floor}`,
        sub: tier,
        checks: [monthly(`monthly.redmoon.${index}`, "Feito")],
      })),
    },
    {
      id: "hydra",
      title: "Hydra",
      rows: [1, 2, 3, 4, 5].map((floor) => ({
        id: `hydra-${floor}`,
        title: `Hydra ${floor}f`,
        checks: [monthly(`monthly.hydra.${floor}`, "Feito")],
      })),
    },
  ],
};

export const WEEKLIES_SECTIONS: WeekliesSection[] = [
  dailySchedule,
  expeditions,
  kentBosses,
  dungeons,
  summonMissions,
  monthlyMission,
];

export const WEEKLIES_CADENCE: Record<string, WeekliesCadence> = (() => {
  const map: Record<string, WeekliesCadence> = {};
  for (const section of WEEKLIES_SECTIONS) {
    for (const group of section.groups) {
      for (const row of group.rows) {
        for (const item of row.checks) map[item.key] = item.cadence;
      }
    }
  }
  return map;
})();

export function weekliesCadenceOf(key: string): WeekliesCadence | undefined {
  return WEEKLIES_CADENCE[key];
}

const TIMEZONE = process.env.APP_TIMEZONE || "Europe/Lisbon";

function datePartsInZone(date = new Date()): { year: number; month: number; day: number; weekday: number } {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  });
  const parts = formatter.formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const weekdayShort = get("weekday");
  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const weekday = Math.max(0, weekdays.indexOf(weekdayShort));
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    weekday,
  };
}

/** Chave do período atual para o item: dia, semana (segunda) ou mês, no fuso da app. */
export function weekliesPeriodKey(cadence: WeekliesCadence, date = new Date()): string {
  const { year, month, day, weekday } = datePartsInZone(date);
  const pad = (value: number) => String(value).padStart(2, "0");
  if (cadence === "daily") return `${year}-${pad(month)}-${pad(day)}`;
  if (cadence === "monthly") return `${year}-${pad(month)}`;
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() - weekday);
  return `${utc.getUTCFullYear()}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())}`;
}

export function weekliesTodayWeekday(): number {
  return datePartsInZone().weekday;
}

export function weekliesPeriodLabel(cadence: WeekliesCadence): string {
  if (cadence === "daily") return "Reseta todo dia";
  if (cadence === "monthly") return "Reseta todo mês";
  const { weekday } = datePartsInZone();
  const remaining = 7 - weekday;
  return remaining === 1 ? "Reseta amanhã" : `Reseta em ${remaining} dias`;
}

export const WEEKLIES_TOTAL_ITEMS = Object.keys(WEEKLIES_CADENCE).length;
