import { describe, expect, test } from "vitest";
import {
  seedRngState,
  type LearnedActiveSkill,
  type LearnedBuffSkill,
  type SimEvent,
} from "../../src/contracts/index.ts";
import {
  createFixtureContent,
  createFixtureSetup,
  createIdleInput,
  createSim,
  createSimContent,
  createSkillRegistry,
  fixtureAutopilot,
  FIXTURE_HERO,
  registerHuyenLoiSkills,
} from "../../src/sim/index.ts";
import { BOSS, createArena, DUMMY, hitsIn } from "./skills.huyenLoi.harness.ts";

const CONTROL_CASES = [
  { skillId: "loiTrong", variantId: null, stun: 0.35, slow: 0 },
  { skillId: "loiTrong", variantId: "loiTrong-b", stun: 1, slow: 0 },
  { skillId: "tranPhu", variantId: null, stun: 0, slow: 0.6 },
  { skillId: "lietDiaChan", variantId: null, stun: 0, slow: 1.2 },
  { skillId: "lietDiaChan", variantId: "lietDiaChan-a", stun: 0.6, slow: 0 },
  {
    skillId: "thienTeTanLoi",
    variantId: "thienTeTanLoi-b",
    stun: 0.5,
    slow: 0,
  },
] as const;

describe("crowd control", () => {
  test.each(CONTROL_CASES)(
    "$skillId $variantId is reduced to 30% on bosses",
    ({ skillId, variantId, stun, slow }) => {
      for (const [kind, scale] of [
        [DUMMY, 1],
        [BOSS, 0.3],
      ] as const) {
        const level = variantId === null ? 1 : 4;
        const arena = createArena({
          actives: [{ skillId, level, variantId }],
        });
        const { slot } = arena.spawn(80, 0, kind);
        for (let tick = 0; tick < 40; tick += 1) {
          if (hitsIn(arena.run(1)).length > 0) break;
        }
        const { stunSeconds, slowSeconds } = arena.rt.enemies;
        expect(stunSeconds[slot]).toBeCloseTo(stun * scale);
        expect(slowSeconds[slot]).toBeCloseTo(slow * scale);
      }
    },
  );
});

describe("buffs", () => {
  test.each([
    { level: 1, aura: 6, taken: 0.85 },
    { level: 6, aura: 18.5, taken: 0.75 },
  ] as const)(
    "Hộ Thể Lôi Cương level $level guards, pulses and expires",
    ({ level, aura, taken }) => {
      const arena = createArena({
        buffs: [{ skillId: "hoTheLoiCuong", level }],
      });
      arena.spawn(60, 0);
      const events = arena.run(1, { buffSlot0: true });
      expect(arena.rt.snapshot.hero.shield).toBe(72);
      expect(arena.rt.buffModifiers.damageTakenMultiplier).toBeCloseTo(taken);
      events.push(...arena.run(320));
      const hits = hitsIn(events);
      expect(hits).toHaveLength(10);
      for (const hit of hits) expect(hit.amount).toBeCloseTo(aura);
      expect(events.some(({ event }) => event.type === "buffEnded")).toBe(true);
      expect(arena.rt.snapshot.hero.shield).toBe(0);
      expect(arena.rt.buffModifiers.damageTakenMultiplier).toBe(1);
    },
  );

  test.each([
    {
      name: "keeps older shield when the grant hits the max HP cap",
      before: 360,
      absorbed: 0,
      added: 0,
      after: 360,
    },
    {
      name: "keeps shield gained after its own was spent",
      before: 0,
      absorbed: 72,
      added: 50,
      after: 50,
    },
    {
      name: "removes only its unspent shield",
      before: 100,
      absorbed: 30,
      added: 0,
      after: 100,
    },
  ])("Hộ Thể Lôi Cương $name", ({ before, absorbed, added, after }) => {
    const arena = createArena({
      buffs: [{ skillId: "hoTheLoiCuong", level: 1 }],
    });
    arena.spawn(600, 0);
    arena.rt.addShield(before);
    arena.run(1, { buffSlot0: true });
    arena.rt.addShield(-absorbed);
    arena.run(1);
    arena.rt.addShield(added);
    const events = arena.run(320);
    expect(events.some(({ event }) => event.type === "buffEnded")).toBe(true);
    expect(arena.rt.snapshot.hero.shield).toBeCloseTo(after);
  });

  test.each([
    { level: 1, damage: 1.06, attackSpeed: 1.08 },
    { level: 6, damage: 1.135, attackSpeed: 1.155 },
  ] as const)(
    "Dẫn Lôi Quy Nguyên level $level empowers the next casts",
    ({ level, damage, attackSpeed }) => {
      const arena = createArena({
        actives: [{ skillId: "lienLoi", level: 1, variantId: null }],
        buffs: [{ skillId: "danLoiQuyNguyen", level }],
      });
      arena.spawn(100, 0);
      const events = arena.run(1, { buffSlot0: true });
      expect(arena.rt.attackSpeed()).toBeCloseTo(attackSpeed);
      events.push(...arena.run(20));
      expect(hitsIn(events)[0]!.amount).toBeCloseTo(22 * damage);
    },
  );
});

const BUFFS: LearnedBuffSkill[] = [
  { skillId: "hoTheLoiCuong", level: 4 },
  { skillId: "danLoiQuyNguyen", level: 4 },
];

const LOADOUTS: readonly LearnedActiveSkill[][] = [
  [
    { skillId: "lienLoi", level: 6, variantId: "lienLoi-b" },
    { skillId: "loiTrong", level: 4, variantId: "loiTrong-a" },
    { skillId: "tranPhu", level: 5, variantId: "tranPhu-a" },
    { skillId: "thienTeTanLoi", level: 4, variantId: "thienTeTanLoi-a" },
  ],
  [
    { skillId: "lienLoi", level: 4, variantId: "lienLoi-a" },
    { skillId: "tranPhu", level: 4, variantId: "tranPhu-b" },
    { skillId: "loiKiemTran", level: 6, variantId: "loiKiemTran-b" },
    { skillId: "lietDiaChan", level: 4, variantId: "lietDiaChan-b" },
  ],
];

function playWave(activeSkills: LearnedActiveSkill[]) {
  const base = createFixtureSetup(3, seedRngState(21, "combat"), {
    ...FIXTURE_HERO,
    hp: 1e9,
    activeSkills,
    buffSkills: BUFFS,
  });
  const sim = createSim(
    {
      ...base,
      wave: { ...base.wave, enemyCount: 400, targetAlive: 60, totalHp: 1e8 },
      stats: { ...base.stats, maxHp: 1e9 },
    },
    {
      skills: registerHuyenLoiSkills(createSkillRegistry()),
      enemies: createFixtureContent().enemies,
      bosses: createSimContent().bosses,
    },
  );
  const input = createIdleInput();
  const events: SimEvent[] = [];
  for (let tick = 0; tick < 2400; tick += 1) {
    fixtureAutopilot(input, tick);
    input.buffSlot0 = tick % 600 === 300;
    input.buffSlot1 = tick % 600 === 450;
    sim.step(input);
    sim.drainEvents((event) => events.push({ ...event }));
  }
  return { sim, events };
}

describe("deterministic replay", () => {
  test.each(LOADOUTS.map((loadout) => [loadout]))(
    "replays a full Huyền Lôi loadout identically",
    (loadout) => {
      const first = playWave(loadout);
      const second = playWave(loadout);
      expect(second.events).toStrictEqual(first.events);
      expect(second.sim.snapshot).toStrictEqual(first.sim.snapshot);
      expect(second.sim.combatRng()).toStrictEqual(first.sim.combatRng());
      const damaging = new Set(
        first.events.flatMap((event) =>
          event.type === "enemyDamaged" ? [event.skillId] : [],
        ),
      );
      for (const { skillId } of loadout) expect(damaging).toContain(skillId);
      expect(damaging).toContain("hoTheLoiCuong");
    },
  );
});
