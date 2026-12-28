import type {
  ActiveSkillSpec,
  BuffSkillSpec,
  SkillEffect,
  SkillSpec,
} from "../schema.ts";

const ARMOR_PEN: SkillEffect = { kind: "armorPen", ratio: 0.2 };
const NUMB: SkillEffect = {
  kind: "numb",
  element: "thuy",
  attackSpeedMultiplier: 0.85,
  seconds: 2,
};
const CHAIN_ON_DEATH: SkillEffect = {
  kind: "chainOnDeath",
  range: 180,
  damagePct: 1,
};
const STORM_LINGER: SkillEffect = {
  kind: "linger",
  element: "thuy",
  seconds: 1,
};
const HEAL_ON_HIT: SkillEffect = {
  kind: "healOnHit",
  maxHpPct: 0.012,
  capPct: 0.04,
};
const RESONANCE: SkillEffect = { kind: "resonanceStrike", strikes: 1 };
const THUNDER_NOVA: SkillEffect = { kind: "nova", radius: 100 };

const loiTruongTran: ActiveSkillSpec = {
  kind: "active",
  id: "loiTruongTran",
  name: "Lôi Trượng Trấn",
  sect: "huyenLoi",
  element: "tho",
  tags: ["strike", "single", "element"],
  phases: { windup: 0.2, active: 0.3, recovery: 0.15 },
  cooldownSeconds: 2.4,
  range: 280,
  aoeRadius: 45,
  baseDamage: 86.4,
  damagePerLevel: 24.96,
  delivery: {
    kind: "strike",
    radius: 45,
    strikes: 1,
    strikeIntervalSeconds: 0,
    distinctTargets: 1,
  },
  effects: [ARMOR_PEN, NUMB],
  variants: [
    {
      id: "loiTruongTran-a",
      name: "Địa Lôi Xuyên Tâm",
      tags: ["strike", "multi-hit", "single", "element"],
      damageMultiplier: 0.38,
      delivery: {
        kind: "strike",
        radius: 45,
        strikes: 3,
        strikeIntervalSeconds: 0.12,
        distinctTargets: 1,
      },
      effects: [ARMOR_PEN, NUMB, { kind: "shred", perHit: 0.1, max: 0.3 }],
    },
    {
      id: "loiTruongTran-b",
      name: "Trấn Nhạc Lôi Quang",
      tags: ["strike", "aoe", "element"],
      damageMultiplier: 0.85,
      delivery: {
        kind: "strike",
        radius: 80,
        strikes: 1,
        strikeIntervalSeconds: 0,
        distinctTargets: 1,
      },
      effects: [
        ARMOR_PEN,
        NUMB,
        { kind: "slow", speedMultiplier: 0.75, seconds: 1.5 },
      ],
    },
  ],
};

const thienLoiVong: ActiveSkillSpec = {
  kind: "active",
  id: "thienLoiVong",
  name: "Thiên Lôi Võng",
  sect: "huyenLoi",
  element: "tho",
  tags: ["zone", "chain", "aoe", "element"],
  phases: { windup: 0.25, active: 0.1, recovery: 0.15 },
  cooldownSeconds: 5.5,
  range: 300,
  aoeRadius: 115,
  baseDamage: 17.29,
  damagePerLevel: 4.09,
  delivery: {
    kind: "zone",
    radius: 115,
    durationSeconds: 3.5,
    tickSeconds: 0.5,
  },
  effects: [CHAIN_ON_DEATH, STORM_LINGER],
  variants: [
    {
      id: "thienLoiVong-a",
      name: "Cửu Cung Lôi Võng",
      tags: ["zone", "chain", "aoe", "element"],
      damageMultiplier: 0.9,
      delivery: {
        kind: "zone",
        radius: 145,
        durationSeconds: 3.5,
        tickSeconds: 0.5,
      },
      effects: [
        CHAIN_ON_DEATH,
        STORM_LINGER,
        { kind: "pull", suPerSecond: 50 },
      ],
    },
    {
      id: "thienLoiVong-b",
      name: "Tử Điện Khóa Hồn",
      tags: ["zone", "chain", "single", "element"],
      damageMultiplier: 1.15,
      delivery: {
        kind: "zone",
        radius: 75,
        durationSeconds: 3.5,
        tickSeconds: 0.5,
      },
      effects: [
        CHAIN_ON_DEATH,
        STORM_LINGER,
        { kind: "eliteBonus", damagePct: 0.45 },
      ],
    },
  ],
};

const nguLoiOanhDinh: ActiveSkillSpec = {
  kind: "active",
  id: "nguLoiOanhDinh",
  name: "Ngũ Lôi Oanh Đỉnh",
  sect: "huyenLoi",
  element: "tho",
  tags: ["strike", "nova", "element"],
  phases: { windup: 0.25, active: 0.7, recovery: 0.15 },
  cooldownSeconds: 4.8,
  range: 300,
  aoeRadius: 45,
  baseDamage: 32,
  damagePerLevel: 8.32,
  delivery: {
    kind: "strike",
    radius: 45,
    strikes: 5,
    strikeIntervalSeconds: 0.1,
    distinctTargets: 5,
  },
  effects: [HEAL_ON_HIT, RESONANCE, THUNDER_NOVA],
  variants: [
    {
      id: "nguLoiOanhDinh-a",
      name: "Thiên Cương Ngũ Lôi",
      tags: ["strike", "nova", "aoe", "element"],
      damageMultiplier: 0.8,
      delivery: {
        kind: "strike",
        radius: 45,
        strikes: 7,
        strikeIntervalSeconds: 0.08,
        distinctTargets: 7,
      },
      effects: [
        HEAL_ON_HIT,
        RESONANCE,
        { kind: "nova", radius: 150 },
        { kind: "stun", seconds: 0.4 },
      ],
    },
    {
      id: "nguLoiOanhDinh-b",
      name: "Huyền Hoàng Tụ Đỉnh",
      tags: ["strike", "single", "element"],
      damageMultiplier: 1.2,
      delivery: {
        kind: "strike",
        radius: 45,
        strikes: 5,
        strikeIntervalSeconds: 0.1,
        distinctTargets: 1,
      },
      effects: [RESONANCE, { kind: "critBonus", bonus: 0.35 }],
    },
  ],
};

const banThachLoiGiap: BuffSkillSpec = {
  kind: "buff",
  id: "banThachLoiGiap",
  name: "Bàn Thạch Lôi Giáp",
  sect: "huyenLoi",
  element: "tho",
  tags: ["nova", "element"],
  role: "defense",
  cooldownSeconds: 15,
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
    armor: 18,
    armorPerLevel: 2.8,
    resist: { element: "moc", reduction: 0.3 },
    lifeSteal: null,
    reflect: { damagePct: 0.35, radius: 95 },
    knockback: null,
  },
};

export const HUYEN_LOI_EXTRA_SKILL_SPECS: readonly SkillSpec[] = [
  loiTruongTran,
  thienLoiVong,
  nguLoiOanhDinh,
  banThachLoiGiap,
];
