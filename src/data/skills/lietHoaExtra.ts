import type {
  ActiveSkillSpec,
  BuffSkillSpec,
  SkillEffect,
  SkillSpec,
} from "../schema.ts";

const BURN: SkillEffect = {
  kind: "burn",
  seconds: 2,
  damagePct: 0.4,
  stackElement: "kim",
  maxStacks: 3,
};
const FIRE_TRAIL: SkillEffect = {
  kind: "fireTrail",
  radius: 30,
  seconds: 1.5,
  tickSeconds: 0.5,
  damagePct: 0.15,
};
const TRAIL_LINGER: SkillEffect = {
  kind: "linger",
  element: "kim",
  seconds: 0.8,
};
const CONTACT_BLAST: SkillEffect = { kind: "contactBlast", radius: 45 };

const hoaLienTram: ActiveSkillSpec = {
  kind: "active",
  id: "hoaLienTram",
  name: "Hỏa Liêm Trảm",
  sect: "lietHoa",
  element: "hoa",
  tags: ["cone", "aoe", "element"],
  phases: { windup: 0.15, active: 0.3, recovery: 0.1 },
  cooldownSeconds: 1.9,
  range: 110,
  aoeRadius: 125,
  baseDamage: 64.6,
  damagePerLevel: 15.96,
  delivery: {
    kind: "cone",
    radius: 125,
    halfAngleRadians: (70 * Math.PI) / 180,
    hits: 1,
    hitIntervalSeconds: 0,
  },
  effects: [BURN],
  variants: [
    {
      id: "hoaLienTram-a",
      name: "Phần Thiên Liêm Vũ",
      tags: ["cone", "aoe", "multi-hit", "element"],
      damageMultiplier: 0.7,
      delivery: {
        kind: "cone",
        radius: 125,
        halfAngleRadians: Math.PI / 2,
        hits: 2,
        hitIntervalSeconds: 0.2,
      },
      effects: [BURN],
    },
    {
      id: "hoaLienTram-b",
      name: "Đoạn Kim Liệt Diễm",
      tags: ["cone", "single", "element"],
      damageMultiplier: 1.1,
      delivery: {
        kind: "cone",
        radius: 150,
        halfAngleRadians: (32.5 * Math.PI) / 180,
        hits: 1,
        hitIntervalSeconds: 0,
      },
      effects: [
        BURN,
        { kind: "armorPen", ratio: 0.35 },
        { kind: "vsArmor", minArmor: 25, damageMultiplier: 1.35 },
      ],
    },
  ],
};

const chuTuocAn: ActiveSkillSpec = {
  kind: "active",
  id: "chuTuocAn",
  name: "Chu Tước Ấn",
  sect: "lietHoa",
  element: "hoa",
  tags: ["strike", "single", "element"],
  phases: { windup: 0.2, active: 0.1, recovery: 0.15 },
  cooldownSeconds: 3.6,
  range: 300,
  aoeRadius: 48,
  baseDamage: 126,
  damagePerLevel: 30.96,
  delivery: {
    kind: "strike",
    radius: 48,
    strikes: 1,
    strikeIntervalSeconds: 0,
    distinctTargets: 1,
  },
  effects: [
    {
      kind: "seal",
      delaySeconds: 1.2,
      accumulatePct: 0.18,
      counterElement: "kim",
      counterPct: 0.24,
      spreadTargets: 0,
      spreadPct: 0,
    },
  ],
  variants: [
    {
      id: "chuTuocAn-a",
      name: "Lan Hỏa Chu Tước",
      tags: ["strike", "aoe", "element"],
      damageMultiplier: 0.95,
      delivery: {
        kind: "strike",
        radius: 48,
        strikes: 1,
        strikeIntervalSeconds: 0,
        distinctTargets: 1,
      },
      effects: [
        {
          kind: "seal",
          delaySeconds: 1.2,
          accumulatePct: 0.18,
          counterElement: "kim",
          counterPct: 0.24,
          spreadTargets: 2,
          spreadPct: 0.5,
        },
      ],
    },
    {
      id: "chuTuocAn-b",
      name: "Phần Tâm Phá Ấn",
      tags: ["strike", "single", "multi-hit", "element"],
      damageMultiplier: 1,
      delivery: {
        kind: "strike",
        radius: 48,
        strikes: 1,
        strikeIntervalSeconds: 0,
        distinctTargets: 1,
      },
      effects: [
        {
          kind: "seal",
          delaySeconds: 0.8,
          accumulatePct: 0.28,
          counterElement: "kim",
          counterPct: 0.28,
          spreadTargets: 0,
          spreadPct: 0,
        },
      ],
    },
  ],
};

const cuuDuongLienHoa: ActiveSkillSpec = {
  kind: "active",
  id: "cuuDuongLienHoa",
  name: "Cửu Dương Liên Hoa",
  sect: "lietHoa",
  element: "hoa",
  tags: ["orbit", "zone", "element"],
  phases: { windup: 0.25, active: 0.1, recovery: 0.15 },
  cooldownSeconds: 6,
  range: 100,
  aoeRadius: 22,
  baseDamage: 25.33,
  damagePerLevel: 6.4,
  delivery: {
    kind: "orbit",
    orbitRadius: 105,
    bladeRadius: 22,
    blades: 4,
    durationSeconds: 4.5,
    tickSeconds: 0.5,
  },
  effects: [CONTACT_BLAST, FIRE_TRAIL, TRAIL_LINGER],
  variants: [
    {
      id: "cuuDuongLienHoa-a",
      name: "Vạn Đóa Hồng Liên",
      tags: ["orbit", "zone", "aoe", "element"],
      damageMultiplier: 0.75,
      delivery: {
        kind: "orbit",
        orbitRadius: 105,
        bladeRadius: 22,
        blades: 6,
        durationSeconds: 4.5,
        tickSeconds: 0.5,
      },
      effects: [
        CONTACT_BLAST,
        FIRE_TRAIL,
        TRAIL_LINGER,
        {
          kind: "sparks",
          speed: 420,
          maxDistance: 160,
          radius: 12,
          damagePct: 1,
        },
      ],
    },
    {
      id: "cuuDuongLienHoa-b",
      name: "Tịnh Thế Kim Liên",
      tags: ["orbit", "zone", "single", "element"],
      damageMultiplier: 1.3,
      delivery: {
        kind: "orbit",
        orbitRadius: 65,
        bladeRadius: 35,
        blades: 3,
        durationSeconds: 4.5,
        tickSeconds: 0.5,
      },
      effects: [
        CONTACT_BLAST,
        FIRE_TRAIL,
        TRAIL_LINGER,
        { kind: "eliteShield", maxHpPct: 0.015, capPct: 0.12 },
      ],
    },
  ],
};

const duongViemHoTam: BuffSkillSpec = {
  kind: "buff",
  id: "duongViemHoTam",
  name: "Dương Viêm Hộ Tâm",
  sect: "lietHoa",
  element: "hoa",
  tags: ["element"],
  role: "defense",
  cooldownSeconds: 16,
  durationSeconds: 6,
  aoeRadius: null,
  auraTickSeconds: null,
  baseDamage: 0,
  damagePerLevel: 0,
  modifiers: {
    damagePct: 0,
    attackSpeedPct: 0,
    moveSpeedPct: 0,
    damageReductionPct: 0,
  },
  modifiersPerLevel: {
    damagePct: 0,
    attackSpeedPct: 0,
    moveSpeedPct: 0,
    damageReductionPct: 0,
  },
  shieldMaxHpPct: 0,
  hpCostPct: 0,
  ward: {
    armor: 0,
    armorPerLevel: 0,
    resist: { element: "thuy", reduction: 0.25 },
    lifeSteal: { element: "hoa", pct: 0.06, pctPerLevel: 0.01 },
    reflect: null,
    knockback: { hpRatio: 0.4, radius: 95, distance: 90 },
  },
};

export const LIET_HOA_EXTRA_SKILL_SPECS: readonly SkillSpec[] = [
  hoaLienTram,
  chuTuocAn,
  cuuDuongLienHoa,
  duongViemHoTam,
];
