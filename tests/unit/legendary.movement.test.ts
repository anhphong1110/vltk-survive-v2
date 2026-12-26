import { describe, expect, it } from "vitest";
import type { LegendaryEffectId } from "../../src/contracts/index.ts";
import {
  BOSS,
  createGearArena,
  DASH_SKILL,
  DUMMY,
  hitsIn,
  seconds,
  triggersIn,
} from "./legendary.harness.ts";

type Arena = ReturnType<typeof createGearArena>;

function hold(arena: Arena) {
  for (const slot of arena.rt.skillBar.active) slot.cooldownSeconds = 999;
}

function release(arena: Arena, index = 0) {
  arena.rt.skillBar.active[index]!.cooldownSeconds = 0;
}

describe("muLongHac", () => {
  function eliteBeyondRange(arena: Arena) {
    const { x } = arena.rt.snapshot.hero;
    const normal = arena.spawn(x - 100, 0);
    const boss = arena.spawn(x + 400, 0, BOSS);
    release(arena);
    const first = hitsIn(arena.run(seconds(0.5)))[0]!;
    return { normal, boss, first };
  }

  function dashArena(legendaries: LegendaryEffectId[], wait: number) {
    const arena = createGearArena({ legendaries, actives: ["lienLoi"] });
    hold(arena);
    arena.run(1, { dash: true, moveX: -1 });
    arena.run(seconds(wait));
    return eliteBeyondRange(arena);
  }

  it("reaches and prefers an elite or boss within 4s of a dash", () => {
    const { boss, first } = dashArena(["muLongHac"], 0.3);
    expect(first.uid).toBe(boss.uid);
  });

  it.each([
    ["without the effect", [], 0.3],
    ["before the dash ends", ["muLongHac"], 0],
    ["after the window", ["muLongHac"], 4.2],
  ] as const)("targets normally %s", (_label, legendaries, wait) => {
    const { normal, first } = dashArena([...legendaries], wait);
    expect(first.uid).toBe(normal.uid);
  });

  it("arms after a dash-tagged skill", () => {
    const arena = createGearArena({
      legendaries: ["muLongHac"],
      actives: [DASH_SKILL, "lienLoi"],
    });
    hold(arena);
    const opener = arena.spawn(80, 0);
    release(arena);
    const events = arena.run(seconds(0.5));
    hold(arena);
    arena.rt.enemies.buffer.x[opener.slot] = -80;
    const boss = arena.spawn(400, 0, BOSS);
    release(arena, 1);
    const hits = hitsIn(arena.run(seconds(0.5)));

    expect(triggersIn(events, "muLongHac")).toHaveLength(0);
    expect(hits[0]!.uid).toBe(boss.uid);
  });
});

describe("voAnhQuan", () => {
  function stillArena(skillId: "thienTeTanLoi" | "tranPhu" | "loiTrong") {
    const arena = createGearArena({
      legendaries: ["voAnhQuan"],
      actives: [skillId],
    });
    hold(arena);
    arena.spawn(80, 0);
    const cast = (waitSeconds: number) => {
      hold(arena);
      const waited = arena.run(seconds(waitSeconds));
      release(arena);
      return [...waited, ...arena.run(seconds(1))];
    };
    return { ...arena, cast };
  }

  it("repeats a strike at 60% after standing still", () => {
    const events = stillArena("thienTeTanLoi").cast(1.3);

    expect(triggersIn(events, "voAnhQuan")).toHaveLength(1);
    expect(hitsIn(events).map((hit) => hit.amount)).toEqual([
      expect.closeTo(88),
      expect.closeTo(88 * 0.6),
    ]);
  });

  it("adds 60% of the total zone damage", () => {
    const arena = stillArena("tranPhu");
    const events = arena.cast(1.3);
    const rest = arena.run(seconds(3));
    const amounts = hitsIn([...events, ...rest]).map((hit) => hit.amount);
    const tick = Math.min(...amounts);

    expect(triggersIn(events, "voAnhQuan")).toHaveLength(1);
    expect(amounts.filter((amount) => amount === tick)).toHaveLength(6);
    expect(Math.max(...amounts)).toBeCloseTo(tick * 6 * 0.6);
  });

  it.each([
    ["thienTeTanLoi", 0.8],
    ["loiTrong", 1.3],
  ] as const)("ignores %s cast after %fs", (skillId, wait) => {
    const events = stillArena(skillId).cast(wait);
    expect(triggersIn(events, "voAnhQuan")).toHaveLength(0);
  });

  it("needs 4s between explosions", () => {
    const arena = stillArena("thienTeTanLoi");
    arena.cast(1.3);
    const early = arena.cast(1);
    const late = arena.cast(1.5);

    expect(triggersIn(early, "voAnhQuan")).toHaveLength(0);
    expect(triggersIn(late, "voAnhQuan")).toHaveLength(1);
  });
});

describe("hanBangLy", () => {
  function trailArena(walk = true) {
    const arena = createGearArena({
      legendaries: ["hanBangLy"],
      actives: ["thienTeTanLoi"],
    });
    hold(arena);
    if (walk) arena.run(seconds(1), { moveX: 1 });
    const x = arena.rt.snapshot.hero.x - 100;
    const doomed = (z: number) => {
      const enemy = arena.spawn(x, z);
      arena.rt.enemies.hp[enemy.slot] = 10;
      return enemy;
    };
    return { ...arena, x, doomed };
  }

  it("slows enemies to 0.65 on a trail lasting 2s", () => {
    const arena = trailArena();
    const { slot } = arena.spawn(arena.x, 0);
    arena.run(1);
    expect(arena.rt.enemies.slowFactor[slot]).toBeCloseTo(0.65);
    expect(arena.rt.enemies.slowSeconds[slot]).toBeGreaterThan(0);

    arena.run(seconds(2.2));
    expect(arena.rt.enemies.slowSeconds[slot]).toBe(0);
  });

  it("bursts for 50% of the killing blow without chaining", () => {
    const arena = trailArena();
    const victim = arena.doomed(0);
    const fragile = arena.doomed(70);
    const sturdy = arena.spawn(arena.x, -70);
    const bystander = arena.spawn(arena.x, 140);
    release(arena);
    const events = arena.run(seconds(1));

    expect(triggersIn(events, "hanBangLy")).toHaveLength(1);
    expect(hitsIn(events, victim.uid)).toHaveLength(1);
    expect(hitsIn(events, fragile.uid)).toHaveLength(1);
    expect(hitsIn(events, sturdy.uid)[0]!.amount).toBeCloseTo(88 * 0.5);
    expect(hitsIn(events, bystander.uid)).toHaveLength(0);
  });

  it("does not burst for an enemy that was not slowed", () => {
    const arena = trailArena(false);
    arena.doomed(0);
    release(arena);

    expect(triggersIn(arena.run(seconds(1)), "hanBangLy")).toHaveLength(0);
  });
});

describe("ngocBoiSongNgu", () => {
  function echoArena(
    legendaries: LegendaryEffectId[],
    skillId: "loiTrong" | "lienLoi",
    positions: readonly number[],
  ) {
    const arena = createGearArena({
      legendaries,
      actives: [skillId],
      buffs: ["danLoiQuyNguyen"],
    });
    hold(arena);
    const uids = positions.map((x) => arena.spawn(x, 0, DUMMY).uid);
    const events = arena.run(seconds(1), { buffSlot0: true });
    const hit = new Set(hitsIn(events).map((entry) => entry.uid));
    return { ...arena, events, reached: uids.map((uid) => hit.has(uid)) };
  }

  it.each([
    ["loiTrong", [80, 150]],
    ["lienLoi", [100, 350]],
  ] as const)("echoes %s 50% wider and keeps its cooldown", (skill, spots) => {
    const arena = echoArena(["ngocBoiSongNgu"], skill, spots);

    expect(triggersIn(arena.events, "ngocBoiSongNgu")).toHaveLength(1);
    expect(arena.reached).toEqual([true, true]);
    expect(arena.rt.skillBar.active[0]!.cooldownSeconds).toBeCloseTo(998, 0);
  });

  it("casts nothing without the effect", () => {
    const arena = echoArena([], "loiTrong", [80]);
    expect(arena.reached).toEqual([false]);
  });
});
