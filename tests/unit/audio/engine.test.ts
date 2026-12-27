import { describe, expect, test } from "vitest";
import {
  COMBAT_DUCK_GAIN,
  INTERMISSION_GAIN,
  MUSIC_DUCK_GAIN,
} from "../../../src/audio/ducking.ts";
import { WebAudioEngine } from "../../../src/audio/engine.ts";
import { CROSSFADE_SECONDS } from "../../../src/audio/musicPlayer.ts";
import { renderMusic } from "../../../src/audio/musicSynth.ts";
import { renderSfx } from "../../../src/audio/sfxSynth.ts";
import { MUSIC_TRACK_IDS, SFX_IDS } from "../../../src/audio/types.ts";
import { chain, FakeAudioContext } from "./fakeAudioContext.ts";

class FakePage extends EventTarget {
  hidden = false;
}

function setup() {
  const gestures = new EventTarget();
  const page = new FakePage();
  const context = new FakeAudioContext();
  let created = 0;
  const deferred: (() => void)[] = [];
  const engine = new WebAudioEngine({
    gestures,
    page,
    defer: (task) => deferred.push(task),
    createContext: () => {
      created += 1;
      return context as unknown as AudioContext;
    },
  });
  return {
    engine,
    context,
    page,
    created: () => created,
    runDeferred: () => {
      while (deferred.length) deferred.shift()!();
    },
    gesture: (type = "pointerdown") => gestures.dispatchEvent(new Event(type)),
    visibility: (hidden: boolean) => {
      page.hidden = hidden;
      page.dispatchEvent(new Event("visibilitychange"));
    },
  };
}

function buses(context: FakeAudioContext) {
  const [, musicDuck, musicScene, musicBus, master, mute] = chain(
    context.loops[0]!,
  );
  return {
    musicDuck: musicDuck!,
    musicScene: musicScene!,
    musicBus: musicBus!,
    master: master!,
    mute: mute!,
  };
}

describe("WebAudioEngine lifecycle", () => {
  test.each(["pointerdown", "keydown", "touchstart"])(
    "creates the context only after a %s gesture",
    (type) => {
      const audio = setup();
      audio.engine.play("levelUp");
      audio.engine.setMusic("zone2", false, false);
      expect(audio.created()).toBe(0);
      audio.gesture(type);
      audio.gesture(type);
      expect(audio.created()).toBe(1);
      expect(audio.context.state).toBe("running");
      expect(audio.context.loops).toHaveLength(1);
    },
  );

  test("suspends while the tab is hidden and resumes after", () => {
    const audio = setup();
    audio.gesture();
    audio.visibility(true);
    expect(audio.context.state).toBe("suspended");
    audio.engine.play("levelUp");
    expect(audio.context.shots).toHaveLength(0);
    audio.visibility(false);
    expect(audio.context.state).toBe("running");
  });

  test("closes the context and ignores gestures after dispose", () => {
    const audio = setup();
    audio.gesture();
    audio.engine.dispose();
    expect(audio.context.state).toBe("closed");
    audio.gesture();
    audio.engine.play("hit");
    expect(audio.created()).toBe(1);
    expect(audio.context.shots).toHaveLength(0);
  });

  test.each([
    ["missing", () => null],
    [
      "throwing",
      () => {
        throw new Error("blocked");
      },
    ],
  ])("stays silent when WebAudio is %s", (_, createContext) => {
    const gestures = new EventTarget();
    const engine = new WebAudioEngine({
      gestures,
      page: new FakePage(),
      createContext,
    });
    expect(() => {
      gestures.dispatchEvent(new Event("keydown"));
      engine.play("heroDied");
      engine.setMusic("boss", true, false);
      engine.applySettings({
        masterVolume: 1,
        musicVolume: 1,
        sfxVolume: 1,
      });
      engine.dispose();
    }).not.toThrow();
  });
});

describe("WebAudioEngine mix", () => {
  test("applies volumes and mute without losing the volumes", () => {
    const audio = setup();
    const settings = { masterVolume: 0.5, musicVolume: 0.4, sfxVolume: 0.3 };
    audio.engine.applySettings(settings);
    audio.gesture();
    const bus = buses(audio.context);
    expect(bus.master.gain.value).toBe(0.5);
    expect(bus.musicBus.gain.value).toBe(0.4);
    expect(bus.mute.gain.value).toBe(1);
    audio.engine.applySettings({ ...settings, muted: true });
    expect(bus.mute.gain.value).toBe(0);
    expect(bus.master.gain.value).toBe(0.5);
  });

  test("creates no source for sounds while muted", () => {
    const audio = setup();
    const settings = { masterVolume: 1, musicVolume: 1, sfxVolume: 1 };
    audio.engine.applySettings({ ...settings, muted: true });
    audio.gesture();
    audio.engine.play("levelUp");
    expect(audio.context.shots).toHaveLength(0);
    audio.engine.applySettings({ ...settings, muted: false });
    audio.engine.play("levelUp");
    expect(audio.context.shots).toHaveLength(1);
  });

  test("routes the whole mix through one output limiter", () => {
    const audio = setup();
    audio.gesture();
    expect(audio.context.compressors).toHaveLength(1);
    const [limiter] = audio.context.compressors;
    expect(buses(audio.context).mute.output).toBe(limiter);
    expect(limiter!.output).toBe(audio.context.destination);
  });

  test("connects straight to the output without a compressor", () => {
    const audio = setup();
    delete audio.context.createDynamicsCompressor;
    audio.gesture();
    expect(buses(audio.context).mute.output).toBe(audio.context.destination);
  });

  test("ducks music and combat sounds for big moments only", () => {
    const audio = setup();
    audio.gesture();
    const { musicDuck } = buses(audio.context);
    audio.engine.play("hit");
    expect(musicDuck.gain.events).toEqual([]);
    const combatDuck = chain(audio.context.shots[0]!)[0]!;
    audio.engine.play("levelUp");
    expect(musicDuck.gain.events).toContainEqual([
      "ramp",
      MUSIC_DUCK_GAIN,
      expect.any(Number),
    ]);
    expect(combatDuck.gain.events).toContainEqual([
      "ramp",
      COMBAT_DUCK_GAIN,
      expect.any(Number),
    ]);
    expect(chain(audio.context.shots[1]!)).not.toContain(combatDuck);
  });

  test("lowers music during intermission and restores it", () => {
    const audio = setup();
    audio.gesture();
    const { musicScene } = buses(audio.context);
    audio.engine.setMusic("zone1", false, true);
    expect(musicScene.gain.lastRamp?.[1]).toBe(INTERMISSION_GAIN);
    audio.engine.setMusic("zone1", false, false);
    expect(musicScene.gain.lastRamp?.[1]).toBe(1);
  });

  test("crossfades between every zone track and the boss track", () => {
    const audio = setup();
    audio.gesture();
    expect(CROSSFADE_SECONDS).toBe(1.2);
    for (const track of MUSIC_TRACK_IDS.slice(1)) {
      audio.context.currentTime += 5;
      const now = audio.context.currentTime;
      const previous = audio.context.loops.filter((s) => !s.stops.length);
      audio.engine.setMusic(track, false, false);
      const next = audio.context.loops.filter((s) => !s.stops.length);
      expect(next).toHaveLength(track === "boss" ? 2 : 1);
      for (const source of previous) {
        expect(source.stops).toEqual([now + CROSSFADE_SECONDS]);
        const deck = chain(source).at(-6)!;
        expect(deck.gain.lastRamp).toEqual(["ramp", 0, now + 1.2]);
      }
      expect(chain(next[0]!)[0]!.gain.lastRamp).toEqual([
        "ramp",
        1,
        now + CROSSFADE_SECONDS,
      ]);
    }
  });

  test("renders every track ahead of the first switch to it", () => {
    const audio = setup();
    audio.gesture();
    audio.runDeferred();
    const rendered = audio.context.createBuffers;
    for (const track of MUSIC_TRACK_IDS) {
      audio.engine.setMusic(track, false, false);
    }
    expect(audio.context.createBuffers).toBe(rendered);
  });

  test("fades the boss climax layer in without restarting the track", () => {
    const audio = setup();
    audio.gesture();
    audio.engine.setMusic("boss", false, false);
    const count = audio.context.sources.length;
    const climax = chain(audio.context.loops.at(-1)!)[0]!;
    expect(climax.gain.value).toBe(0);
    audio.engine.setMusic("boss", true, false);
    expect(audio.context.sources).toHaveLength(count);
    expect(climax.gain.lastRamp?.[1]).toBe(1);
  });
});

function peak(samples: Float32Array): number {
  return samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
}

describe("procedural synthesis", () => {
  test.each(SFX_IDS)("%s renders an audible, unclipped buffer", (id) => {
    const level = peak(renderSfx(id));
    expect(level).toBeGreaterThan(0.05);
    expect(level).toBeLessThanOrEqual(1);
  });

  test("renders five distinct loops with a climax only for the boss", () => {
    const fingerprints = MUSIC_TRACK_IDS.map((track) => {
      const { base, climax } = renderMusic(track);
      expect(peak(base)).toBeGreaterThan(0.05);
      expect(peak(base)).toBeLessThanOrEqual(1);
      expect(climax !== null).toBe(track === "boss");
      return `${base.length}:${base.reduce((sum, v) => sum + Math.abs(v), 0)}`;
    });
    expect(new Set(fingerprints).size).toBe(MUSIC_TRACK_IDS.length);
  });
});
