import {
  BOSSES, BOSS_SPECS, ELEMENTS, ELITE_AFFIXES, EVENTS, GEAR_SETS, GEAR_SLOTS, HEAL_AT_REST,
  DOAN_HON_DAO_TRIGGER_TAGS, LEGENDARY_EFFECTS, LEGENDARY_EFFECT_SLOTS, POTIONS, POTION_SPECS, ROUTE_FORKS, SECTS,
  SECT_SPECS, TOTAL_WAVES, ZONES, ZONE_SPECS, potionPurchaseCap, skillVariantId,
  type ActiveSkillId, type BossId, type SectId,
} from "../../src/contracts/index.ts";
import {
  plannedMorphologies,
  type ActiveSkillSpec, type BossSpec, type BuffSkillSpec, type ContentCatalog,
  type ContentEffect, type EliteAffixParams, type EliteAffixSpec, type EnemySpec,
  type EventSpec, type GearTemplateSpec, type HostileAttackSpec, type IssueCode,
  type LegendaryEffectParams, type LegendaryEffectSpec, type RelicSpec, type RouteSpec,
  type SkillDelivery, type TelegraphSpec, type ValidationIssue, type Validator,
  type WaveTableSpec,
} from "../../src/data/index.ts";

export const strike: SkillDelivery = {
  kind: "strike", radius: 50, strikes: 2, strikeIntervalSeconds: 0.1, distinctTargets: 1,
};
export const bonus: ContentEffect = { kind: "stat", stat: "damagePct", value: 0.1 };
export const telegraph: TelegraphSpec = {
  shape: { kind: "circle", radius: 60 },
  durationSeconds: 0.75,
  anchor: "self",
  count: 1,
  staggerSeconds: 0,
};
export const attack: HostileAttackSpec = {
  id: "chem",
  name: "Chém",
  range: 60,
  cooldownSeconds: 3,
  recoverySeconds: 0.5,
  damageMultiplier: 1,
  telegraph,
  delivery: { kind: "impact" },
};

function activeSkill(id: ActiveSkillId, sect: SectId): ActiveSkillSpec {
  const variant = (key: "a" | "b") => ({
    id: skillVariantId(id, key),
    name: `${id} ${key}`,
    tags: ["strike", "element"] as const,
    damageMultiplier: 1.2,
    delivery: strike,
    effects: [],
  });
  return {
    kind: "active",
    id,
    name: id,
    sect,
    element: SECT_SPECS[sect].element,
    tags: ["strike", "single", "element"],
    phases: { windup: 0.1, active: 0.2, recovery: 0.1 },
    cooldownSeconds: 1,
    range: 300,
    aoeRadius: 50,
    baseDamage: 20,
    damagePerLevel: 5,
    delivery: strike,
    effects: [{ kind: "stun", seconds: 0.3 }],
    variants: [variant("a"), variant("b")],
  };
}

function buffSkills(sect: SectId): BuffSkillSpec[] {
  return SECT_SPECS[sect].buffSkills.map((id, index) => ({
    kind: "buff",
    id,
    name: id,
    sect,
    element: SECT_SPECS[sect].element,
    tags: ["element"],
    role: index === 0 ? "defense" : "offense",
    cooldownSeconds: 14,
    durationSeconds: 5,
    aoeRadius: null,
    auraTickSeconds: null,
    baseDamage: 0,
    damagePerLevel: 0,
    modifiers: { damagePct: 0.1, attackSpeedPct: 0, moveSpeedPct: 0, damageReductionPct: 0.15 },
    modifiersPerLevel: { damagePct: 0.02, attackSpeedPct: 0, moveSpeedPct: 0, damageReductionPct: 0.02 },
    shieldMaxHpPct: 0.1,
    hpCostPct: 0,
  }));
}

function bossSpec(id: BossId): BossSpec {
  const { bodyCount, element, wave } = BOSS_SPECS[id];
  const hasTwoBodies = bodyCount > 1;
  const attacks = hasTwoBodies
    ? [{ ...attack, body: 0 as const }, { ...attack, id: "dam", body: 1 as const }]
    : [{ ...attack, body: null }];
  const phase = (index: 0 | 1) => ({
    name: `P${index + 1}`,
    element: element === "shifting" ? (["kim", "thuy"] as const)[index] : element,
    attackIds: attacks.map((entry) => entry.id),
    moveSpeedMultiplier: 1,
    cooldownMultiplier: 1,
    transitionSeconds: index,
  });
  return {
    id,
    name: id,
    wave,
    bodyCount,
    radius: 40,
    moveSpeed: 100,
    armor: 10,
    xpReward: 200,
    contactDamageMultiplier: 0.8,
    phaseThresholds: [0.5],
    phases: [phase(0), phase(1)],
    attacks,
    partnerEnrage: hasTwoBodies
      ? { moveSpeedMultiplier: 1.2, damageMultiplier: 1.2, cooldownMultiplier: 0.8 }
      : null,
  };
}

const affixParams: EliteAffixParams = {
  tanKhi: { minAoeRadius: 90, damageTakenMultiplier: 0.78 },
  hoGiap: { armorBonus: 30 },
  tocHanh: { moveSpeedMultiplier: 1.35, attackCooldownMultiplier: 0.8 },
  phanTach: { childCount: 2, childHpRatio: 0.2, childRadiusMultiplier: 0.75, childDamageMultiplier: 0.6 },
  hoaHoan: { telegraph, cooldownSeconds: 6, damageMultiplier: 0.8 },
  hanSuong: { telegraph, cooldownSeconds: 7, fieldSeconds: 3, tickSeconds: 0.5, tickDamageMultiplier: 0.25 },
  lienKet: { linkRange: 260, sharedDamagePct: 0.3 },
  phanChan: { telegraph, cooldownSeconds: 5, triggerHpPct: 0.15, windowSeconds: 1, damageMultiplier: 0.9 },
};

const legendaryParams: LegendaryEffectParams = {
  canLongVan: { extraHits: 2, damagePct: 0.3 },
  doanHonDao: { charges: 1, armorPenBonus: 0.3, bleedSeconds: 3, bleedTickSeconds: 0.5, bleedDamagePct: 0.6 },
  giapVayDong: { hpLossPct: 0.3, windowSeconds: 1, novaRadius: 120, novaDamagePct: 2, buffCooldownRefundPct: 0.3 },
  huyetTamY: { lifeStealPct: 0.05, shieldMaxHpPct: 0.2, shieldSeconds: 5 },
  muLongHac: { rangePct: 0.35, windowSeconds: 4 },
  voAnhQuan: { stillSeconds: 0.6, damagePct: 0.25 },
  ungCuoiGio: { graceSeconds: 0.2, dashCooldownRefundPct: 0.5, attackSpeedPct: 0.2, hasteSeconds: 3 },
  hanBangLy: { trailRadius: 45, trailSeconds: 2, speedMultiplier: 0.65, burstRadius: 60, burstDamagePct: 0.5 },
  ngocBoiSongNgu: { radiusPct: 0.3, damagePct: 0.3 },
  amDuongBoi: {
    damagePct: 0.3, kimArmorPenBonus: 0.2, mocHealMaxHpPct: 0.01, thuySpeedMultiplier: 0.75,
    thuySlowSeconds: 1.5, hoaBurnSeconds: 2, hoaBurnTickSeconds: 0.5, hoaBurnDamagePct: 0.3,
    thoStunSeconds: 0.3,
  },
};

const enemies: EnemySpec[] = ZONES.flatMap((zone) =>
  [1, 2, 3].map((position) => ({
    id: `enemy:vung${zone}Quai${position}` as const,
    name: "Quái",
    archetype: "chaser" as const,
    zone,
    firstWave: ZONE_SPECS[zone].firstWave,
    lastWave: ZONE_SPECS[zone].lastWave,
    element: ZONE_SPECS[zone].elements[0]!,
    radius: 16,
    moveSpeed: 100,
    armor: 0,
    hpWeight: 1,
    spawnWeight: 1,
    xpReward: 5,
    contactDamageMultiplier: 1,
    preferredDistance: 0,
    attacks: [attack],
    behavior: "Đuổi theo hero",
  })),
);

export const plainGear: GearTemplateSpec = {
  defId: "gear:vuKhi",
  name: "Vũ khí",
  slot: "weapon",
  rarities: ["common", "uncommon", "rare"],
  baseStats: [{ stat: "damagePct", value: 0.1 }],
  hiddenStat: { stat: "critChance", value: 0.02 },
  setId: null,
  tagPassive: { tag: "element", effectPct: 0.1 },
  legendaryEffectId: null,
  dropWeight: 1,
};
const setPieces = GEAR_SETS.flatMap((setId) =>
  GEAR_SLOTS.slice(0, 4).map((slot): GearTemplateSpec => ({
    ...plainGear,
    defId: `gear:${setId}${slot}`,
    slot,
    rarities: ["rare"],
    setId,
  })),
);
const legendaryGear = LEGENDARY_EFFECTS.map((id): GearTemplateSpec => ({
  ...plainGear,
  defId: `gear:${id}`,
  slot: LEGENDARY_EFFECT_SLOTS[id],
  rarities: ["legendary"],
  tagPassive: null,
  legendaryEffectId: id,
}));

export const waves = Array.from({ length: TOTAL_WAVES }, (_, index): WaveTableSpec => {
  const wave = index + 1;
  const morphologies = plannedMorphologies(wave);
  const bossId = BOSSES.find((id) => BOSS_SPECS[id].wave === wave) ?? null;
  const active = enemies.filter(
    (enemy) => enemy.firstWave <= wave && enemy.lastWave >= wave,
  );
  return {
    wave,
    morphologies,
    roster: bossId === null ? active.map((enemy) => enemy.id) : [],
    affixPool: morphologies.includes("elite") ? ELITE_AFFIXES : [],
    bossId,
  };
});

export const event: EventSpec = {
  id: "tanQuyenCamThuat",
  name: "Biến cố",
  description: "Một cuốn bí kíp nằm giữa đường.",
  firstWave: 2,
  choices: [
    { id: "nhan", label: "Nhận", costs: [{ kind: "hp", maxHpPct: 0.2 }], gains: [{ kind: "gold", budgetPct: 0.3 }] },
    { id: "tuChoi", label: "Từ chối", costs: [], gains: [] },
  ],
};
export const route: RouteSpec = {
  afterWave: 2,
  branches: [
    {
      name: "Đường vàng",
      morphology: "swarm",
      nodeTypes: ["gold", "event"],
      rewards: [{ kind: "gold", budgetPct: 0.25 }],
    },
    {
      name: "Đường nghỉ",
      morphology: "elite",
      nodeTypes: ["rest"],
      rewards: [{ kind: "heal", maxHpPct: HEAL_AT_REST }],
    },
  ],
};
export const relic: RelicSpec = {
  id: "relic:khoiDau",
  name: "Bảo vật",
  unlock: { kind: "default" },
  benefits: [bonus],
  drawbacks: [{ kind: "runModifier", modifier: "damageTakenPct", value: 0.05 }],
};

export const catalog: ContentCatalog = {
  skills: SECTS.flatMap((sect) => [
    ...SECT_SPECS[sect].activeSkills.map((id) => activeSkill(id, sect)),
    ...buffSkills(sect),
  ]),
  enemies,
  affixes: ELITE_AFFIXES.map(
    (id) =>
      ({ id, name: id, firstWave: 3, spawnWeight: 1, behavior: id, params: affixParams[id] }) as EliteAffixSpec,
  ),
  bosses: BOSSES.map(bossSpec),
  waves,
  routes: ROUTE_FORKS.map(({ afterWave }) => ({ ...route, afterWave })),
  events: EVENTS.map((id) => ({ ...event, id })),
  gear: [
    ...GEAR_SLOTS.map((slot) => ({ ...plainGear, slot, defId: `gear:${slot}` as const })),
    ...setPieces,
    ...legendaryGear,
  ],
  gearSets: GEAR_SETS.map((id) => ({
    id,
    name: id,
    pieces: setPieces.filter((piece) => piece.setId === id).map((piece) => piece.defId),
    bonuses: { 2: [bonus], 4: [bonus] },
  })),
  gems: ELEMENTS.map((element) => ({ element, name: element, stat: "damagePct", valueByTier: [0.05, 0.1, 0.15] })),
  reforgePools: GEAR_SLOTS.map((slot) => ({ slot, lines: [{ stat: "armor", min: 2, max: 6 }] })),
  legendaries: LEGENDARY_EFFECTS.map(
    (id) =>
      ({
        id,
        name: id,
        slot: LEGENDARY_EFFECT_SLOTS[id],
        trigger: "skillHit",
        triggerTags: id === "doanHonDao" ? DOAN_HON_DAO_TRIGGER_TAGS : ["element"],
        cooldownSeconds: id === "canLongVan" ? 2.5 : id === "ungCuoiGio" ? 5 : 1,
        mechanic: id,
        params: legendaryParams[id],
      }) as LegendaryEffectSpec,
  ),
  tomes: Array.from({ length: 7 }, (_, index) => ({
    id: `manual:biKip${index}` as const,
    name: "Bí Kíp",
    requiredTags: [],
    offerWeight: 1,
    effects: [bonus],
  })),
  relics: [relic],
  potions: POTIONS.map((id) => ({
    id,
    name: id,
    bonus: POTION_SPECS[id].bonus,
    baseCost: POTION_SPECS[id].baseCost,
    capByZone: ZONES.map((zone) => potionPurchaseCap(id, zone)),
  })),
};

export const skill = activeSkill("lienLoi", "huyenLoi");
export const buff = buffSkills("huyenLoi")[0]!;
export const enemy = enemies[0]!;
export const boss = bossSpec("traiChuHacLam");
export const twinBoss = bossSpec("songDaoHuynhDe");
export const finalBoss = bossSpec("voDienTongSu");
export const legendary = catalog.legendaries[0]!;
export const legendaryItem = legendaryGear[0]!;

export const replaceFirst = <T>(items: readonly T[], first: T): T[] => [first, ...items.slice(1)];
export const summary = (issues: readonly ValidationIssue[]) =>
  issues.map(({ path, code }) => `${path}: ${code}`);

export type InvalidCase = readonly [string, Validator, unknown, string, IssueCode];
