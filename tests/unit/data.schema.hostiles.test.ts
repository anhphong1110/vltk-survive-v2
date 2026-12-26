import { describe, expect, test } from "vitest";
import {
  validateBossSpec, validateEliteAffixSpec, validateEnemySpec, type HostileAttackSpec,
} from "../../src/data/index.ts";
import {
  attack, boss, catalog, enemy, finalBoss, summary, telegraph, twinBoss, type InvalidCase,
} from "./data.schema.fixtures.ts";

const affix = catalog.affixes.find(({ id }) => id === "hoaHoan")!;
const frost = catalog.affixes.find(({ id }) => id === "hanSuong")!;

const withTelegraph = (durationSeconds: number): HostileAttackSpec => ({
  ...attack,
  telegraph: { ...telegraph, durationSeconds },
});
const withField = (tickSeconds: number) => ({
  ...enemy,
  attacks: [{ ...attack, delivery: { kind: "field", radius: 60, durationSeconds: 1, tickSeconds, tickDamageMultiplier: 0.2 } }],
});
const withFrostTick = (tickSeconds: number) => ({ ...frost, params: { ...frost.params, tickSeconds } });
const withThresholds = (...phaseThresholds: number[]) => ({
  ...boss,
  phaseThresholds,
  phases: Array.from({ length: phaseThresholds.length + 1 }, () => boss.phases[0]!),
});
const withSecondPhase = (attackIds: string[]) => ({
  ...twinBoss,
  phases: [twinBoss.phases[0], { ...twinBoss.phases[1], attackIds }],
});

const enemyCases: readonly InvalidCase[] = [
  ["unprefixed enemy ID", validateEnemySpec, { ...enemy, id: "cuocPhi" }, "id", "unknownId"],
  ["element outside the zone", validateEnemySpec, { ...enemy, element: "thuy" }, "element", "contractMismatch"],
  ["waves outside the zone", validateEnemySpec, { ...enemy, lastWave: 9 }, "firstWave", "contractMismatch"],
  ["enemy without attacks", validateEnemySpec, { ...enemy, attacks: [] }, "attacks", "emptyPool"],
  ["duplicate attack IDs", validateEnemySpec, { ...enemy, attacks: [attack, attack] }, "attacks[1].id", "duplicateId"],
  ["attack longer than its cooldown", validateEnemySpec, { ...enemy, attacks: [{ ...attack, cooldownSeconds: 1 }] }, "attacks[0].cooldownSeconds", "invalidPhaseTiming"],
  ["field tick beyond the field", validateEnemySpec, withField(2), "attacks[0].delivery.tickSeconds", "invalidPhaseTiming"],
];

const bossCases: readonly InvalidCase[] = [
  ["short telegraph on a wave 5 boss", validateBossSpec, { ...boss, attacks: [{ ...withTelegraph(0.7), body: null }] }, "attacks[0].telegraph.durationSeconds", "telegraphTooShort"],
  ["unknown boss ID", validateBossSpec, { ...boss, id: "longVuong" }, "id", "unknownId"],
  ["boss on the wrong wave", validateBossSpec, { ...boss, wave: 10 }, "wave", "contractMismatch"],
  ["ascending thresholds", validateBossSpec, withThresholds(0.3, 0.6), "phaseThresholds[1]", "outOfRange"],
  ["single-phase boss", validateBossSpec, withThresholds(), "phaseThresholds", "invalidCount"],
  ["four-phase boss", validateBossSpec, withThresholds(0.75, 0.5, 0.25), "phaseThresholds", "invalidCount"],
  ["phase count apart from thresholds", validateBossSpec, { ...boss, phaseThresholds: [0.6, 0.3] }, "phases", "invalidCount"],
  ["phase with an unknown attack", validateBossSpec, { ...boss, phases: [boss.phases[0], { ...boss.phases[1], attackIds: ["bay"] }] }, "phases[1].attackIds[0]", "unknownReference"],
  ["final boss that keeps its element", validateBossSpec, { ...finalBoss, phases: [finalBoss.phases[0], finalBoss.phases[0]] }, "phases[1].element", "contractMismatch"],
  ["twin boss without a partner enrage", validateBossSpec, { ...twinBoss, partnerEnrage: null }, "partnerEnrage", "contractMismatch"],
  ["phase that leaves body 1 unarmed", validateBossSpec, withSecondPhase(["chem"]), "phases[1].attackIds", "missingContent"],
  ["phase that leaves body 0 unarmed", validateBossSpec, withSecondPhase(["dam"]), "phases[1].attackIds", "missingContent"],
];

const affixCases: readonly InvalidCase[] = [
  ["unknown affix ID", validateEliteAffixSpec, { ...affix, id: "voHinh" }, "id", "unknownId"],
  ["affix with a short telegraph", validateEliteAffixSpec, { ...affix, params: { ...affix.params, telegraph: withTelegraph(0.5).telegraph } }, "params.telegraph.durationSeconds", "telegraphTooShort"],
  ["tanKhi apart from the damage rules", validateEliteAffixSpec, { ...catalog.affixes[0], params: { minAoeRadius: 90, damageTakenMultiplier: 0.5 } }, "params.damageTakenMultiplier", "contractMismatch"],
  ["frost tick beyond the field", validateEliteAffixSpec, withFrostTick(4), "params.tickSeconds", "invalidPhaseTiming"],
];

describe("hostile specs", () => {
  test.each([...enemyCases, ...bossCases, ...affixCases])(
    "rejects %s",
    (_, validate, value, path, code) => {
      expect(summary(validate(value))).toEqual([`${path}: ${code}`]);
    },
  );

  test("accepts a three-phase boss", () => {
    expect(validateBossSpec(withThresholds(0.66, 0.33))).toEqual([]);
  });

  test("accepts a tick as long as its field", () => {
    expect(validateEnemySpec(withField(1))).toEqual([]);
    expect(validateEliteAffixSpec(withFrostTick(3))).toEqual([]);
  });

  test("requires 0.75s telegraphs only through wave 5", () => {
    const lateEnemy = { ...enemy, firstWave: 6 };
    expect(validateEnemySpec({ ...enemy, attacks: [withTelegraph(0.75)] })).toEqual([]);
    expect(validateEnemySpec({ ...lateEnemy, attacks: [withTelegraph(0.5)] })).toEqual([]);
    expect(
      summary(validateEnemySpec({ ...enemy, firstWave: 5, attacks: [withTelegraph(0.74)] })),
    ).toEqual(["attacks[0].telegraph.durationSeconds: telegraphTooShort"]);
  });
});
