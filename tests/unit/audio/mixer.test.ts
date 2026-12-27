import { describe, expect, test } from "vitest";
import {
  COMBAT_DUCK_GAIN,
  DUCK_HOLD_SECONDS,
  DUCK_RELEASE_SECONDS,
  INTERMISSION_GAIN,
  MUSIC_DUCK_GAIN,
  scheduleDuck,
} from "../../../src/audio/ducking.ts";
import {
  GOLD_STREAK_MAX,
  GOLD_STREAK_STEP,
  MAX_VOICES,
  SfxMixer,
} from "../../../src/audio/mixer.ts";
import { SFX_SPECS } from "../../../src/audio/sfxSpecs.ts";
import { SFX_IDS, type SfxId } from "../../../src/audio/types.ts";
import { FakeParam } from "./fakeAudioContext.ts";

function voices(mixer: SfxMixer): SfxId[] {
  return Array.from({ length: MAX_VOICES }, (_, slot) =>
    mixer.voiceAt(slot),
  ).filter((id) => id !== null);
}

function fillWithCombatAndRewards(mixer: SfxMixer): void {
  const combat: SfxId[] = ["hit", "kill", "crit"];
  const rewards: SfxId[] = [
    "levelUp",
    "dropRare",
    "dropLegendary",
    "forgeEnhance",
    "gemSocket",
    "dropCommon",
  ];
  for (const id of [...combat, ...rewards, ...rewards]) mixer.request(id, 0);
  mixer.request("shopBuy", 0);
}

describe("SfxMixer tiers", () => {
  test("assigns the three priority tiers", () => {
    const tiers = (tier: number) =>
      SFX_IDS.filter((id) => SFX_SPECS[id].tier === tier);
    expect(tiers(1)).toEqual([
      "telegraph",
      "bossPhase",
      "lowHp",
      "shieldBreak",
      "heroDied",
    ]);
    expect(tiers(3)).toEqual(["crit", "kill", "hit"]);
  });

  test("every tier 1 warning ducks the mix", () => {
    const silent = SFX_IDS.filter(
      (id) => SFX_SPECS[id].tier === 1 && !SFX_SPECS[id].ducks,
    );
    expect(silent).toEqual([]);
  });

  test("never drops tier 1: it evicts the oldest combat voice at cap", () => {
    const mixer = new SfxMixer(() => 0.5);
    fillWithCombatAndRewards(mixer);
    expect(voices(mixer)).toHaveLength(MAX_VOICES);
    expect(mixer.request("hit", 75)).toBe(-1);
    const slot = mixer.request("bossPhase", 80);
    expect(slot).toBeGreaterThanOrEqual(0);
    expect(mixer.voiceAt(slot)).toBe("bossPhase");
    expect(voices(mixer)).toHaveLength(MAX_VOICES);
    expect(voices(mixer)).not.toContain("hit");
  });

  test("keeps admitting tier 1 when no lower tier voice is left", () => {
    const mixer = new SfxMixer();
    const alarms: SfxId[] = [
      "telegraph",
      "bossPhase",
      "shieldBreak",
      "heroDied",
      "lowHp",
    ];
    for (let step = 0; step < 40; step += 1) {
      const id = alarms[step % alarms.length]!;
      const slot = mixer.request(id, step * 2000);
      expect(slot).toBeGreaterThanOrEqual(0);
    }
  });

  test("a full bus rejects new combat sounds", () => {
    const mixer = new SfxMixer();
    for (let step = 0; step < MAX_VOICES; step += 1) {
      mixer.request("shopBuy", step);
      mixer.request("gemSocket", step);
      mixer.request("levelUp", step);
      mixer.request("dropRare", step);
      mixer.request("shieldBreak", step);
      mixer.request("bossPhase", step);
      mixer.request("forgeEnhance", step);
    }
    mixer.request("telegraph", 100);
    mixer.request("telegraph", 200);
    expect(voices(mixer)).toHaveLength(MAX_VOICES);
    expect(mixer.request("crit", 200)).toBe(-1);
  });
});

describe("SfxMixer limits", () => {
  test.each([
    ["hit", 50],
    ["kill", 60],
    ["gold", 40],
    ["crit", 70],
    ["lowHp", 2000],
    ["telegraph", 100],
  ] as const)("%s waits %i ms between starts", (id, cooldown) => {
    const mixer = new SfxMixer();
    expect(mixer.request(id, 0)).toBeGreaterThanOrEqual(0);
    expect(mixer.request(id, cooldown - 1)).toBe(-1);
    expect(mixer.request(id, cooldown)).toBeGreaterThanOrEqual(0);
  });

  test("rejects a fourth overlapping kill voice", () => {
    const mixer = new SfxMixer(() => 0.5);
    const slots = [0, 60, 120, 180].map((at) => mixer.request("kill", at));
    expect(slots.map((slot) => slot >= 0)).toEqual([true, true, true, false]);
  });

  test.each(["hit", "kill"] as const)("never stacks over 3 %s voices", (id) => {
    const mixer = new SfxMixer();
    expect(SFX_SPECS[id].maxVoices).toBe(3);
    for (let step = 0; step < 40; step += 1) {
      mixer.request(id, step * SFX_SPECS[id].cooldownMs);
      expect(voices(mixer).length).toBeLessThanOrEqual(3);
    }
  });

  test.each(["hit", "kill"] as const)("jitters %s pitch within 5%%", (id) => {
    const low = new SfxMixer(() => 0);
    low.request(id, 0);
    expect(low.rate).toBeCloseTo(0.95);
    const high = new SfxMixer(() => 1);
    high.request(id, 0);
    expect(high.rate).toBeCloseTo(1.05);
  });

  test("climbs pitch over a gold streak and resets after a pause", () => {
    const mixer = new SfxMixer();
    const rates: number[] = [];
    for (let step = 0; step < 20; step += 1) {
      mixer.request("gold", step * 100);
      rates.push(mixer.rate);
    }
    expect(rates[0]).toBe(1);
    expect(rates[1]).toBeCloseTo(1 + GOLD_STREAK_STEP);
    expect(rates[19]).toBeCloseTo(1 + GOLD_STREAK_MAX * GOLD_STREAK_STEP);
    mixer.request("gold", 10_000);
    expect(mixer.rate).toBe(1);
  });
});

describe("ducking", () => {
  test("uses -6 dB music, -4 dB combat and -3 dB intermission", () => {
    expect(MUSIC_DUCK_GAIN).toBeCloseTo(0.501, 3);
    expect(COMBAT_DUCK_GAIN).toBeCloseTo(0.631, 3);
    expect(INTERMISSION_GAIN).toBeCloseTo(0.708, 3);
  });

  test("holds the duck then recovers over 0.4s", () => {
    const gain = new FakeParam(1);
    scheduleDuck(gain, MUSIC_DUCK_GAIN, 10);
    expect(DUCK_HOLD_SECONDS).toBeGreaterThanOrEqual(0.6);
    expect(DUCK_HOLD_SECONDS).toBeLessThanOrEqual(1);
    expect(DUCK_RELEASE_SECONDS).toBe(0.4);
    expect(gain.events.slice(-2)).toEqual([
      ["set", MUSIC_DUCK_GAIN, 10 + DUCK_HOLD_SECONDS],
      ["ramp", 1, 10 + DUCK_HOLD_SECONDS + DUCK_RELEASE_SECONDS],
    ]);
  });
});
