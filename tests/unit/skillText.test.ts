import { describe, expect, test } from "vitest";
import type { HeroState } from "../../src/contracts/hero.ts";
import type {
  ActiveSkillSpec,
  BuffSkillSpec,
} from "../../src/data/schema/skills.ts";
import { HUYEN_LOI_SKILL_SPECS } from "../../src/data/skills/huyenLoi.ts";
import { createSkillCatalog } from "../../src/view-models/shared/labels.ts";
import { levelUpCard } from "../../src/view-models/journey/levelUpVm.ts";
import {
  buffUpgradeDetails,
  skillDetails,
  type DetailLineVm,
} from "../../src/view-models/shared/skillText.ts";
import { WaveSession } from "../../src/render/loop/waveSession.ts";

const texts = (lines: readonly DetailLineVm[]) => lines.map(({ text }) => text);

const NO_MODIFIERS = {
  damagePct: 0,
  attackSpeedPct: 0,
  moveSpeedPct: 0,
  damageReductionPct: 0,
};

const burningBlood: BuffSkillSpec = {
  kind: "buff",
  id: "nhienHuyetCong",
  name: "Nhiên Huyết Công",
  sect: "lietHoa",
  element: "hoa",
  tags: ["element"],
  role: "offense",
  cooldownSeconds: 20,
  durationSeconds: 8,
  auraTickSeconds: null,
  aoeRadius: null,
  baseDamage: 0,
  damagePerLevel: 0,
  modifiers: { ...NO_MODIFIERS, damagePct: 0.25 },
  modifiersPerLevel: { ...NO_MODIFIERS, damagePct: 0.05 },
  shieldMaxHpPct: 0,
  hpCostPct: 0.1,
};

const fireDash: ActiveSkillSpec = {
  kind: "active",
  id: "xichViemXung",
  name: "Xích Viêm Xung",
  sect: "lietHoa",
  element: "hoa",
  tags: ["dash", "element", "pierce"],
  phases: { windup: 0.1, active: 0.3, recovery: 0.1 },
  cooldownSeconds: 4,
  range: 200,
  aoeRadius: null,
  baseDamage: 100,
  damagePerLevel: 10,
  delivery: {
    kind: "dash",
    distance: 240,
    halfWidth: 30,
    passes: 1,
    passIntervalSeconds: 0,
    trailSeconds: 2,
    trailTickSeconds: 0.5,
    trailTickDamage: [20, 22, 24],
  },
  effects: [
    {
      kind: "groundFire",
      radius: 60,
      seconds: 3,
      tickSeconds: 0.5,
      tickDamage: [25, 28, 31],
    },
    { kind: "explosion", trigger: "kill", radius: 80, damagePct: 0.5 },
    { kind: "healOnKill", maxHpPct: 0.02, maxKillsPerCast: 5 },
  ],
  variants: [
    {
      id: "xichViemXung-a",
      name: "Viêm Ảnh",
      tags: ["strike", "element"],
      damageMultiplier: 1,
      delivery: {
        kind: "strike",
        radius: 70,
        strikes: 3,
        strikeIntervalSeconds: 0.1,
        distinctTargets: 3,
      },
      effects: [],
    },
    {
      id: "xichViemXung-b",
      name: "Viêm Bộc",
      tags: ["strike", "element"],
      damageMultiplier: 1,
      delivery: {
        kind: "strike",
        radius: 90,
        strikes: 2,
        strikeIntervalSeconds: 0.1,
        distinctTargets: 1,
      },
      effects: [],
    },
  ],
};

const catalog = createSkillCatalog([fireDash, burningBlood]);

function lietHoaHero(): HeroState {
  return {
    ...new WaveSession().run.hero,
    sectId: "lietHoa",
    activeSkills: [{ skillId: "xichViemXung", level: 1, variantId: null }],
    buffSkills: [{ skillId: "nhienHuyetCong", level: 1 }],
  };
}

describe("data-driven skill text", () => {
  test("describes fire trails, ground fire, kill blasts and healing", () => {
    const details = texts(skillDetails(fireDash, 1));
    expect(details).toEqual([
      "Phân thân lửa xung 240 su, 1 lượt (hero giữ vị trí)",
      "Vệt lửa 2s: 20 sát thương mỗi 0.5s",
      "Vùng lửa bán kính 60, 3s: 25 sát thương mỗi 0.5s",
      "Nổ khi hạ mục tiêu: 50% sát thương đòn, bán kính 80",
      "Kết liễu hồi 2% Max HP (tối đa 5/lần)",
      "Sát thương 100",
      "Hồi chiêu 4s",
    ]);
  });

  test("never calls a non-lightning strike a lightning bolt", () => {
    const details = texts(skillDetails(fireDash, 4, "xichViemXung-b")).join("\n");
    expect(details).toContain("2 đòn giáng cùng 1 mục tiêu, bán kính 90");
    for (const spec of [...HUYEN_LOI_SKILL_SPECS, fireDash]) {
      expect(texts(skillDetails(spec, 1)).join("\n")).not.toContain("tia sét");
    }
  });

  test("states how long a slow lasts", () => {
    const slowing: ActiveSkillSpec = {
      ...fireDash,
      effects: [{ kind: "slow", speedMultiplier: 0.6, seconds: 2 }],
    };
    expect(texts(skillDetails(slowing, 1))).toContain(
      "Làm chậm còn 60% trong 2s",
    );
  });

  test("shows the HP price of a buff and its old and new values", () => {
    expect(buffUpgradeDetails(burningBlood, 1, 2)).toEqual([
      { text: "Sát thương +25% → +30%" },
      {
        text: "↓ −10% HP hiện tại khi kích hoạt (không hạ dưới 1 HP)",
        tone: "cost",
      },
      { text: "Kéo dài 8s" },
    ]);
  });
});

describe("level up cards", () => {
  test("carry the school element of the skill they offer", () => {
    const card = levelUpCard(
      lietHoaHero(),
      { kind: "upgrade", skillId: "nhienHuyetCong", toLevel: 2 },
      catalog,
    );
    expect(card.elementId).toBe("hoa");
    expect(card.details).toContainEqual({ text: "Sát thương +25% → +30%" });
    expect(card.details.filter((line) => line.tone === "cost")).toHaveLength(1);
    const variant = levelUpCard(
      lietHoaHero(),
      { kind: "variant", variantId: "xichViemXung-a" },
      catalog,
    );
    expect(variant).toMatchObject({ elementId: "hoa", name: "Viêm Ảnh" });
  });
});
