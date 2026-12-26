import { describe, expect, test } from "vitest";
import {
  buffModifiersAtLevel, skillDamageAtLevel, validateContentCatalog, validateEnemySpecs,
  validateEventSpec, validateGearSetSpec, validateGearTemplateSpec, validateGearTemplateSpecs,
  validateGemSpecs, validateLegendaryEffectSpec, validatePotionSpec, validateReforgePoolSpecs,
  validateRelicSpec, validateRelicSpecs, validateRouteSpec, validateSkillSpec,
  validateSkillSpecs, validateTomeSpec, validateWaveTableSpec, type ContentCatalog,
  type LegendaryEffectSpec,
} from "../../src/data/index.ts";
import {
  createBossRegistry, createEnemyRegistry, createSkillRegistry,
} from "../../src/sim/registries.ts";
import {
  attack, bonus, boss, buff, catalog, enemy, event, legendary, legendaryItem, plainGear, relic,
  replaceFirst, route, skill, strike, summary, waves, type InvalidCase,
} from "./data.schema.fixtures.ts";

const gearSet = catalog.gearSets[0]!;
const potion = catalog.potions[0]!;
const tome = catalog.tomes[0]!;

const groundFire = { kind: "groundFire", radius: 60, seconds: 1, tickSeconds: 2, tickDamage: [4, 5, 6] } as const;
const slowAura = { ...buff, aoeRadius: 80, auraTickSeconds: 6, baseDamage: 5 };
const slowTrail = {
  ...skill,
  tags: ["dash", "pierce", "element"],
  aoeRadius: null,
  delivery: {
    kind: "dash", distance: 300, halfWidth: 30, passes: 1, passIntervalSeconds: 0,
    trailSeconds: 1, trailTickSeconds: 2, trailTickDamage: [4, 5, 6],
  },
} as const;

function legendaryWith(id: LegendaryEffectSpec["id"], change: object) {
  const effect = catalog.legendaries.find((entry) => entry.id === id)!;
  return { ...effect, params: { ...effect.params, ...change } };
}

const skillCases: readonly InvalidCase[] = [
  ["unknown skill ID", validateSkillSpec, { ...skill, id: "loiThan" }, "id", "unknownId"],
  ["unknown element", validateSkillSpec, { ...skill, element: "phong" }, "element", "unknownElement"],
  ["element of another sect", validateSkillSpec, { ...skill, element: "hoa" }, "element", "contractMismatch"],
  ["skill of another sect", validateSkillSpec, { ...skill, sect: "lietHoa", element: "hoa" }, "sect", "contractMismatch"],
  ["unknown tag", validateSkillSpec, { ...skill, tags: ["strike", "laser"] }, "tags[1]", "unknownTag"],
  ["empty tags", validateSkillSpec, { ...skill, tags: [] }, "tags", "emptyPool"],
  ["tags without the delivery", validateSkillSpec, { ...skill, tags: ["element"] }, "tags", "contractMismatch"],
  ["negative cooldown", validateSkillSpec, { ...skill, cooldownSeconds: -1 }, "cooldownSeconds", "outOfRange"],
  ["non-finite damage", validateSkillSpec, { ...skill, baseDamage: Number.NaN }, "baseDamage", "invalidType"],
  ["zero windup", validateSkillSpec, { ...skill, phases: { ...skill.phases, windup: 0 } }, "phases.windup", "outOfRange"],
  ["missing recovery", validateSkillSpec, { ...skill, phases: { windup: 0.1, active: 0.2 } }, "phases.recovery", "invalidType"],
  ["phases longer than the cooldown", validateSkillSpec, { ...skill, cooldownSeconds: 0.35 }, "phases", "invalidPhaseTiming"],
  ["burst longer than the active phase", validateSkillSpec, { ...skill, delivery: { ...strike, strikes: 4 } }, "delivery", "invalidPhaseTiming"],
  ["aoeRadius apart from the delivery", validateSkillSpec, { ...skill, aoeRadius: 95 }, "aoeRadius", "contractMismatch"],
  ["one variant", validateSkillSpec, { ...skill, variants: [skill.variants[0]] }, "variants", "missingVariant"],
  ["no variants", validateSkillSpec, { ...skill, variants: [] }, "variants", "missingVariant"],
  ["repeated variant", validateSkillSpec, { ...skill, variants: [skill.variants[0], skill.variants[0]] }, "variants[1].id", "missingVariant"],
  ["variant with an unknown tag", validateSkillSpec, { ...skill, variants: [skill.variants[0], { ...skill.variants[1], tags: ["laser"] }] }, "variants[1].tags[0]", "unknownTag"],
  ["buff outlasting its cooldown", validateSkillSpec, { ...buff, durationSeconds: 14 }, "durationSeconds", "invalidPhaseTiming"],
  ["aura without a radius", validateSkillSpec, { ...buff, auraTickSeconds: 0.5, baseDamage: 5 }, "auraTickSeconds", "contractMismatch"],
  ["aura tick beyond the buff", validateSkillSpec, slowAura, "auraTickSeconds", "invalidPhaseTiming"],
  ["ground fire tick beyond the fire", validateSkillSpec, { ...skill, effects: [groundFire] }, "effects[0].tickSeconds", "invalidPhaseTiming"],
  ["dash trail tick beyond the trail", validateSkillSpec, slowTrail, "delivery", "invalidPhaseTiming"],
];

const itemCases: readonly InvalidCase[] = [
  ["unknown rarity", validateGearTemplateSpec, { ...plainGear, rarities: ["common", "mythic"], tagPassive: null }, "rarities[1]", "unknownRarity"],
  ["unknown passive tag", validateGearTemplateSpec, { ...plainGear, tagPassive: { tag: "laser", effectPct: 0.1 } }, "tagPassive.tag", "unknownTag"],
  ["rare gear without a passive", validateGearTemplateSpec, { ...plainGear, tagPassive: null }, "tagPassive", "contractMismatch"],
  ["legendary without an effect", validateGearTemplateSpec, { ...legendaryItem, legendaryEffectId: null }, "legendaryEffectId", "contractMismatch"],
  ["legendary in the wrong slot", validateGearTemplateSpec, { ...legendaryItem, slot: "boots" }, "slot", "contractMismatch"],
  ["set with too few pieces", validateGearSetSpec, { ...gearSet, pieces: gearSet.pieces.slice(1) }, "pieces", "invalidCount"],
  ["set without a 4-piece bonus", validateGearSetSpec, { ...gearSet, bonuses: { 2: [bonus], 4: [] } }, "bonuses.4", "emptyPool"],
  ["unknown gem element", validateGemSpecs, [{ ...catalog.gems[0], element: "phong" }], "[0].element", "unknownElement"],
  ["gem tiers that do not grow", validateGemSpecs, [{ ...catalog.gems[0], valueByTier: [0.1, 0.1, 0.2] }], "[0].valueByTier[1]", "outOfRange"],
  ["empty reforge pool", validateReforgePoolSpecs, [{ slot: "weapon", lines: [] }], "[0].lines", "emptyPool"],
  ["unknown legendary ID", validateLegendaryEffectSpec, { ...legendary, id: "kiemThan" }, "id", "unknownId"],
  ["unknown trigger tag", validateLegendaryEffectSpec, { ...legendary, triggerTags: ["laser"] }, "triggerTags[0]", "unknownTag"],
  ["legendary with a missing parameter", validateLegendaryEffectSpec, { ...legendary, params: { extraHits: 2 } }, "params.damagePct", "invalidType"],
  ["bleed tick beyond the bleed", validateLegendaryEffectSpec, legendaryWith("doanHonDao", { bleedTickSeconds: 4 }), "params.bleedTickSeconds", "invalidPhaseTiming"],
  ["burn tick beyond the burn", validateLegendaryEffectSpec, legendaryWith("amDuongBoi", { hoaBurnTickSeconds: 3 }), "params.hoaBurnTickSeconds", "invalidPhaseTiming"],
  ["canLongVan off its locked hits", validateLegendaryEffectSpec, legendaryWith("canLongVan", { extraHits: 3 }), "params.extraHits", "contractMismatch"],
  ["canLongVan off its locked damage", validateLegendaryEffectSpec, legendaryWith("canLongVan", { damagePct: 0.45 }), "params.damagePct", "contractMismatch"],
  ["canLongVan without its cooldown", validateLegendaryEffectSpec, { ...legendaryWith("canLongVan", {}), cooldownSeconds: 0 }, "cooldownSeconds", "contractMismatch"],
  ["ungCuoiGio without its cooldown", validateLegendaryEffectSpec, { ...legendaryWith("ungCuoiGio", {}), cooldownSeconds: 0 }, "cooldownSeconds", "contractMismatch"],
  ["doanHonDao missing a required tag", validateLegendaryEffectSpec, { ...legendaryWith("doanHonDao", {}), triggerTags: ["projectile", "strike", "nova"] }, "triggerTags", "contractMismatch"],
  ["unknown tome tag", validateTomeSpec, { ...tome, requiredTags: ["laser"] }, "requiredTags[0]", "unknownTag"],
  ["tome without effects", validateTomeSpec, { ...tome, effects: [] }, "effects", "emptyPool"],
  ["skill parameter on the wrong tag", validateTomeSpec, { ...tome, effects: [{ kind: "tagParam", tag: "nova", param: "chainTargets", value: 1 }] }, "effects[0].param", "contractMismatch"],
  ["relic without a drawback", validateRelicSpec, { ...relic, drawbacks: [] }, "drawbacks", "emptyPool"],
  ["two default relics", validateRelicSpecs, [relic, { ...relic, id: "relic:khac" }], "", "invalidCount"],
  ["potion price apart from the contract", validatePotionSpec, { ...potion, baseCost: potion.baseCost + 1 }, "baseCost", "contractMismatch"],
  ["potion cap apart from the contract", validatePotionSpec, { ...potion, capByZone: [9, ...potion.capByZone.slice(1)] }, "capByZone[0]", "contractMismatch"],
];

const [accept, decline] = event.choices;
const [goldBranch, restBranch] = route.branches;
const eventGaining = (kind: string) => ({ ...event, choices: [{ ...accept, gains: [{ kind }] }, decline] });
const runCases: readonly InvalidCase[] = [
  ["unknown event ID", validateEventSpec, { ...event, id: "leHoi" }, "id", "unknownId"],
  ["event without a decline", validateEventSpec, { ...event, choices: [accept, { ...accept, id: "khac" }] }, "choices", "missingContent"],
  ["cost without a gain", validateEventSpec, { ...event, choices: [{ ...accept, gains: [] }, decline] }, "choices[0].gains", "emptyPool"],
  ["cost that would kill the hero", validateEventSpec, { ...event, choices: [{ ...accept, costs: [{ kind: "hp", maxHpPct: 1 }] }, decline] }, "choices[0].costs[0].maxHpPct", "outOfRange"],
  ["an event reward that needs the manual phase", validateEventSpec, eventGaining("manual"), "choices[0].gains[0].kind", "unknownId"],
  ["legendary reward before wave 10", validateEventSpec, { ...event, choices: [{ ...accept, gains: [{ kind: "gear", rarity: "legendary", slot: null }] }, decline] }, "firstWave", "outOfRange"],
  ["fork on the wrong wave", validateRouteSpec, { ...route, afterWave: 3 }, "afterWave", "outOfRange"],
  ["fork with one branch", validateRouteSpec, { ...route, branches: [goldBranch] }, "branches", "invalidCount"],
  ["branches with equal morphology", validateRouteSpec, { ...route, branches: [goldBranch, { ...restBranch, morphology: "swarm" }] }, "branches[1].morphology", "duplicateValue"],
  ["node without its reward", validateRouteSpec, { ...route, branches: [{ ...goldBranch, rewards: [] }, restBranch] }, "branches[0].rewards", "contractMismatch"],
  ["wave without enemies", validateWaveTableSpec, { ...waves[2], roster: [] }, "roster", "emptyPool"],
  ["elite wave without affixes", validateWaveTableSpec, { ...waves[2], affixPool: [] }, "affixPool", "emptyPool"],
  ["boss wave without its boss", validateWaveTableSpec, { ...waves[4], bossId: null }, "bossId", "contractMismatch"],
];

describe("content specs", () => {
  test("accepts a catalog that covers every contract ID", () => {
    expect(validateContentCatalog(catalog)).toEqual([]);
  });

  test.each([...skillCases, ...itemCases, ...runCases])(
    "rejects %s",
    (_, validate, value, path, code) => {
      expect(summary(validate(value))).toEqual([`${path}: ${code}`]);
    },
  );

  test("lets an event grant a random manual without a phase change", () => {
    expect(validateEventSpec(eventGaining("randomManual"))).toEqual([]);
  });

  test("scales damage and buffs from level 1", () => {
    expect(skillDamageAtLevel(skill, 1)).toBe(20);
    expect(skillDamageAtLevel(skill, 4)).toBe(35);
    expect(buffModifiersAtLevel(buff, 6).damageReductionPct).toBeCloseTo(0.25);
  });
});

describe("content lists", () => {
  test("rejects empty lists and values that are not lists", () => {
    expect(summary(validateSkillSpecs([]))).toEqual([": emptyPool"]);
    expect(summary(validateSkillSpecs(null))).toEqual([": invalidType"]);
  });

  test("locates duplicate IDs", () => {
    expect(summary(validateSkillSpecs([skill, buff, skill]))).toEqual(["[2].id: duplicateId"]);
    expect(summary(validateEnemySpecs([enemy, enemy]))).toEqual(["[1].id: duplicateId"]);
    expect(summary(validateGearTemplateSpecs([plainGear, plainGear], "gear"))).toEqual(["gear[1].defId: duplicateId"]);
  });

  test("reports every issue in one pass", () => {
    const broken = { ...skill, id: "loiThan", element: "phong", cooldownSeconds: 0 };
    expect(summary(validateSkillSpecs([broken])).sort()).toEqual([
      "[0].cooldownSeconds: outOfRange",
      "[0].element: unknownElement",
      "[0].id: unknownId",
    ]);
  });
});

describe("content catalog", () => {
  const summon = { ...attack, body: null, delivery: { kind: "summon", enemyId: "enemy:khongCo", count: 2, hpRatio: 0.01 } } as const;

  test.each<[string, Partial<ContentCatalog>, string]>([
    ["a missing skill", { skills: catalog.skills.slice(1) }, "skills: missingContent"],
    ["a missing event", { events: catalog.events.slice(1) }, "events: missingContent"],
    ["a roster enemy from another zone", { waves: replaceFirst(waves, { ...waves[0]!, roster: [...waves[0]!.roster, "enemy:vung4Quai1"] }) }, "waves[0].roster[3]: unknownReference"],
    ["a summon of an unknown enemy", { bosses: replaceFirst(catalog.bosses, { ...boss, attacks: [{ ...attack, body: null }, { ...summon, id: "goi" }] }) }, "bosses[0].attacks[1].delivery.enemyId: unknownReference"],
    ["a legendary without a gear template", { gear: catalog.gear.filter((item) => item !== legendaryItem) }, "legendaries[0]: invalidCount"],
    ["a legendary no sect can trigger", { legendaries: replaceFirst(catalog.legendaries, { ...legendary, triggerTags: ["orbit"] }) }, "legendaries[0].triggerTags: unknownReference"],
  ])("rejects %s", (_, change, expected) => {
    expect(new Set(summary(validateContentCatalog({ ...catalog, ...change })))).toEqual(new Set([expected]));
  });

  test("prefixes section issues and survives a missing catalog", () => {
    const skills = [{ ...skill, cooldownSeconds: 0 }, ...catalog.skills.slice(1)];
    expect(summary(validateContentCatalog({ ...catalog, skills }))).toEqual(["skills[0].cooldownSeconds: outOfRange"]);
    expect(validateContentCatalog(null)).toHaveLength(Object.keys(catalog).length);
  });

  test("feeds the simulation registries", () => {
    const behavior = { update: () => undefined };
    const skills = createSkillRegistry().register({ ...skill, onActivate: () => undefined }).register(buff);
    const hostiles = createEnemyRegistry().register({ ...enemy, behavior });
    const bosses = createBossRegistry().register({ ...boss, element: boss.phases[0]!.element, behavior });
    expect(skills.get(skill.id)).toMatchObject({ phases: skill.phases, aoeRadius: 50 });
    expect(hostiles.get(enemy.id).hpWeight).toBe(enemy.hpWeight);
    expect(bosses.get(boss.id).phaseThresholds).toEqual(boss.phaseThresholds);
  });
});
