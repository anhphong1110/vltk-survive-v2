import { describe, expect, test } from "vitest";
import {
  AudioDirector,
  type AudioModelView,
  type AudioRunView,
} from "../../../src/audio/director.ts";
import type { AudioPort, SfxId } from "../../../src/audio/types.ts";
import { GEAR_RARITIES, type GearRarity } from "../../../src/contracts/gear.ts";
import type { RunPhase } from "../../../src/contracts/run.ts";
import type { PickupKind } from "../../../src/contracts/simEvents.ts";
import { ENTITY_FLAGS } from "../../../src/contracts/snapshot.ts";
import { defaultSettings } from "../../../src/save/codecs.ts";

function setup() {
  const played: SfxId[] = [];
  const music: [string, boolean, boolean][] = [];
  const applied: unknown[] = [];
  const port: AudioPort = {
    applySettings: (settings) => applied.push(settings),
    play: (id) => played.push(id),
    setMusic: (...state) => music.push(state),
    dispose: () => {},
  };
  const enemies = {
    count: 2,
    uid: new Uint32Array([1, 2]),
    flags: new Uint8Array([0, ENTITY_FLAGS.boss]),
    affixMask: new Uint16Array([0, 0]),
  };
  const hero = { hp: 100, maxHp: 100 };
  const run = {
    phase: "combat" as RunPhase,
    wave: 1,
    levelUpOffer: null,
    hero: { level: 1 },
    inventory: { gear: [] as { instanceId: number; rarity: GearRarity }[] },
    sim: { snapshot: { hero, enemies: enemies as never } },
  } satisfies AudioRunView;
  const model = {
    flow: { screen: "run" as const },
    runSerial: 1,
    simulating: true,
    settings: defaultSettings(),
  } satisfies AudioModelView;
  const director = new AudioDirector(port);
  director.observe(model, run);
  const observe = () => director.observe(model, run);
  const gain = (instanceId: number, rarity: GearRarity) => {
    run.inventory = {
      gear: [...run.inventory.gear, { instanceId, rarity }],
    };
  };
  return { director, model, run, played, music, applied, observe, gain };
}

const pickup = (kind: PickupKind, rarityIndex: number) =>
  ({
    type: "pickupCollected",
    kind,
    rarityIndex,
    amount: 1,
    x: 0,
    z: 0,
  }) as const;

describe("AudioDirector music", () => {
  test.each([
    [1, "zone1"],
    [8, "zone2"],
    [16, "zone3"],
    [24, "zone4"],
    [30, "boss"],
    [10, "boss"],
  ] as const)("plays wave %i on the %s track", (wave, track) => {
    const audio = setup();
    audio.run.wave = wave;
    audio.observe();
    expect(audio.music.at(-1)).toEqual([track, false, false]);
  });

  test("raises the boss track from the second boss phase until cleared", () => {
    const audio = setup();
    audio.run.wave = 30;
    audio.observe();
    audio.director.event(
      {
        type: "bossPhaseChanged",
        enemyUid: 2,
        bossId: "tanThuyHoang" as never,
        phaseIndex: 1,
        element: "kim",
      },
      audio.run,
    );
    audio.observe();
    expect(audio.played).toContain("bossPhase");
    expect(audio.music.at(-1)).toEqual(["boss", true, false]);
    audio.director.event(
      { type: "waveCleared", clearSeconds: 10 },
      audio.run,
    );
    audio.observe();
    expect(audio.music.at(-1)).toEqual(["boss", false, false]);
  });

  test.each(["shop", "forge", "pathMap", "rest"] as const)(
    "marks the %s phase as intermission",
    (phase) => {
      const audio = setup();
      audio.run.phase = phase;
      audio.observe();
      expect(audio.music.at(-1)).toEqual(["zone1", false, true]);
    },
  );
});

describe("AudioDirector cues", () => {
  test("forwards settings once per change", () => {
    const audio = setup();
    audio.observe();
    expect(audio.applied).toHaveLength(1);
    audio.model.settings = { ...audio.model.settings, muted: true };
    audio.observe();
    expect(audio.applied).toHaveLength(2);
  });

  test("warns below a quarter health while simulating", () => {
    const audio = setup();
    audio.run.sim.snapshot.hero.hp = 25;
    audio.observe();
    expect(audio.played).toEqual([]);
    audio.run.sim.snapshot.hero.hp = 24;
    audio.observe();
    expect(audio.played).toEqual(["lowHp"]);
  });

  test("announces level ups and drops by rarity", () => {
    const audio = setup();
    audio.run.hero.level = 2;
    audio.observe();
    audio.gain(1, "uncommon");
    audio.observe();
    audio.gain(2, "legendary");
    audio.observe();
    expect(audio.played).toEqual(["levelUp", "dropCommon", "dropLegendary"]);
  });

  test("cues shop and forge actions, favouring a legendary drop", () => {
    const audio = setup();
    audio.run.inventory = { gear: [] };
    audio.director.acted("enhanceSlot", audio.run);
    audio.gain(1, "rare");
    audio.director.acted("buyOffer", audio.run);
    audio.gain(2, "legendary");
    audio.director.acted("buyOffer", audio.run);
    audio.director.acted("buyOffer", audio.run);
    expect(audio.played).toEqual([
      "forgeEnhance",
      "shopBuy",
      "dropLegendary",
    ]);
  });

  test("telegraphs only boss or affix attacks", () => {
    const audio = setup();
    const telegraph = (sourceUid: number) =>
      audio.director.event(
        {
          type: "telegraphStarted",
          telegraphUid: 1,
          sourceUid,
          durationSeconds: 0.9,
          x: 0,
          z: 0,
        },
        audio.run,
      );
    telegraph(1);
    expect(audio.played).toEqual([]);
    telegraph(2);
    expect(audio.played).toEqual(["telegraph"]);
  });

  test("maps combat events to their sounds", () => {
    const audio = setup();
    audio.director.event({ type: "heroShieldBroken" }, audio.run);
    audio.director.event({ type: "heroDied", killedBy: null }, audio.run);
    audio.director.event(pickup("gold", 0), audio.run);
    audio.director.event(pickup("xp", 0), audio.run);
    expect(audio.played).toEqual(["shieldBreak", "heroDied", "gold"]);
  });

  test.each([
    [0, "dropCommon"],
    [1, "dropCommon"],
    [2, "dropRare"],
    [3, "dropLegendary"],
  ] as const)("cues a gear drop of rarity %i as %s", (rarityIndex, cue) => {
    const audio = setup();
    audio.director.event(pickup("gear", rarityIndex), audio.run);
    expect(audio.played).toEqual([cue]);
  });

  test.each(GEAR_RARITIES.map((rarity, index) => [rarity, index] as const))(
    "cues %s gear entering the inventory like its drop",
    (rarity, rarityIndex) => {
      const gained = setup();
      gained.gain(1, rarity);
      gained.observe();
      const dropped = setup();
      dropped.director.event(pickup("gear", rarityIndex), dropped.run);
      expect(gained.played).toEqual(dropped.played);
    },
  );
});
