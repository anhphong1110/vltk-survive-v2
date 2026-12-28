import { Color } from "three";
import type { Material } from "three";
import { describe, expect, test } from "vitest";
import {
  affixBit,
  createWorldSnapshot,
  ELEMENTS,
  ENTITY_FLAGS,
  PERFORMANCE_TARGETS,
  suToWorldUnits,
} from "../../src/contracts/index.ts";
import type { BuffSkillId, SkillId } from "../../src/contracts/index.ts";
import { B34_BOSSES } from "../../src/data/bosses/b34.ts";
import { ELITE_AFFIX_CATALOG } from "../../src/data/enemies/affixes.ts";
import { LEGENDARY_SPECS_BY_ID } from "../../src/data/gear/legendaries.ts";
import { RELIC_SPECS } from "../../src/data/gear/relics.ts";
import { ALL_SKILL_SPECS } from "../../src/data/skills/catalog.ts";
import { RenderEngine } from "../../src/render/index.ts";
import { MAX_BURST_OPACITY } from "../../src/render/instancing/burstPool.ts";
import { MAX_PLAYER_BURST_MS } from "../../src/render/loop/combatEffects.ts";
import { STATUS_GLYPHS } from "../../src/render/shaders/statusGlyph.ts";
import { TRANSPARENT_LAYERS } from "../../src/render/shaders/stencilLayer.ts";
import { ELEMENT_VFX_PALETTES } from "../../src/render/vfx/elementPalettes.ts";
import * as catalog from "../../src/render/vfx/skillVfxCatalog.ts";
import {
  cappedLayers,
  cappedLifetimeMs,
  VFX_CUES,
} from "../../src/render/vfx/vfxCues.ts";
import { VFX_STYLES } from "../../src/render/vfx/vfxTypes.ts";
import { createGearArena } from "./legendary.harness.ts";
import { createWorstCaseWorld } from "./render.fixtures.ts";
import {
  addEnemies,
  attribute,
  castEvent,
  damaged,
  draw,
  hexOf,
  show,
  simHitboxRadius,
  transform,
} from "./vfx.harness.ts";

const { SKILL_VFX_SPECS } = catalog;

const RING_SKILLS = Object.values(SKILL_VFX_SPECS).filter(
  ({ kind, radiusSu }) =>
    (kind === "aoe" || kind === "buff") && radiusSu !== undefined,
);

function expectWithin5Percent(
  actual: number | undefined,
  expected: number,
): void {
  expect(actual).toBeGreaterThanOrEqual(expected * 0.95);
  expect(actual).toBeLessThanOrEqual(expected * 1.05);
}

describe("skill VFX catalog", () => {
  test("covers all 16 skills inside their element rhythm", () => {
    const ids = ALL_SKILL_SPECS.map((spec) => spec.id).sort();
    expect(ids).toHaveLength(16);
    expect(Object.keys(SKILL_VFX_SPECS).sort()).toEqual(ids);
    const bands = {
      kim: [180, 320],
      moc: [250, 450],
      thuy: [240, 420],
      hoa: [200, 380],
      tho: [160, 340],
    } as const;
    for (const spec of Object.values(SKILL_VFX_SPECS)) {
      const [shortest, longest] = bands[spec.element];
      expect(spec.lifetimeMs).toBeGreaterThanOrEqual(shortest);
      expect(spec.lifetimeMs).toBeLessThanOrEqual(longest);
    }
  });

  test.each([
    ["tranPhu", undefined],
    ["loiKiemTran", undefined],
    ["hoaTienLienChau", "lietHoa"],
    ["phiDaoHoiToan", "lietHoa"],
    ["hoaVuManThien", "lietHoa"],
  ] as const)("matches the %s hitbox the sim spawns", (id, school) => {
    expectWithin5Percent(
      SKILL_VFX_SPECS[id].radiusSu,
      simHitboxRadius(id, school),
    );
  });

  test.each([
    "loiTrong",
    "thienTeTanLoi",
    "lietDiaChan",
    "viemBocTram",
    "phuongHoangNietBan",
    "hoTheLoiCuong",
    "phanThanQuyet",
  ] as const)("matches the %s area the sim resolves", (id) => {
    const school = ALL_SKILL_SPECS.find((spec) => spec.id === id)!.element;
    const arena = createGearArena({
      school: school === "hoa" ? "lietHoa" : undefined,
    });
    expectWithin5Percent(
      SKILL_VFX_SPECS[id].radiusSu,
      arena.rt.content.skills.get(id).aoeRadius!,
    );
  });

  test("uses the dash half width and omits radii without a hitbox", () => {
    expectWithin5Percent(SKILL_VFX_SPECS.xichViemXung.radiusSu, 26);
    const radiusless: SkillId[] = ["lienLoi", "danLoiQuyNguyen"];
    for (const id of [...radiusless, "nhienHuyetCong"] as const) {
      expect(SKILL_VFX_SPECS[id].radiusSu).toBeUndefined();
    }
    expect(catalog.skillRadiusSu("loiTrong", "loiTrong-a")).toBe(165);
  });

  test("keeps combat cue sizes equal to the game data", () => {
    const boss = (id: string) => B34_BOSSES.find((entry) => entry.id === id)!;
    const ring = boss("huyetMaTuongQuan").attacks.find(
      (attack) => attack.id === "luyenNguc",
    )!.telegraph!.shape;
    if (ring.kind !== "ring") throw new Error("Expected a ring telegraph");
    const stun = RELIC_SPECS.flatMap((relic) => relic.benefits).flatMap(
      (benefit) =>
        benefit.kind === "triggered" && benefit.action.kind === "stun"
          ? [benefit.action.radius]
          : [],
    );

    expectWithin5Percent(
      catalog.TAN_KHI_RADIUS_SU,
      ELITE_AFFIX_CATALOG.tanKhi.params.minAoeRadius,
    );
    expectWithin5Percent(
      catalog.LIEN_KET_MAX_RANGE_SU,
      ELITE_AFFIX_CATALOG.lienKet.params.linkRange,
    );
    expectWithin5Percent(catalog.LUYEN_NGUC_SAFE_CORE_SU, ring.innerRadius);
    expect(stun).not.toHaveLength(0);
    for (const radius of [
      ...stun,
      LEGENDARY_SPECS_BY_ID.giapVayDong.params.novaRadius,
    ]) {
      expectWithin5Percent(catalog.SHIELD_BREAK_PULSE_SU, radius);
    }
    expect(boss("voDienTongSu").phases[1]!.transitionSeconds * 1000).toBe(
      catalog.M30_SWAP_CUE_MS,
    );
  });
});

describe("element palettes", () => {
  test("follow the style guide and never use the hostile red", () => {
    const colors = Object.fromEntries(
      Object.entries(ELEMENT_VFX_PALETTES).map(
        ([element, { primary, core, trail, edge, shape }]) => [
          element,
          [primary, core, trail, edge, shape].join(" "),
        ],
      ),
    );

    expect(colors).toEqual({
      kim: "#FCE39A #FFF9DD #CEAE62 #382D16 diamond",
      moc: "#82E6A3 #DAFFCF #409A70 #103725 leaf",
      thuy: "#80DCFF #E0FAFF #478FC4 #102B45 drop",
      hoa: "#FF946F #FFE4A3 #D25943 #481D21 flame",
      tho: "#FFE27A #FFFDF0 #F2B33D #E8832A bolt",
    });
    expect(JSON.stringify(ELEMENT_VFX_PALETTES)).not.toMatch(/FF1F5A/i);
  });

  test("outline player fire fields and keep the red lining hostile", () => {
    const world = createWorldSnapshot();
    world.fields.count = 2;
    world.fields.radius.fill(80);
    world.fields.elementIndex.fill(ELEMENTS.indexOf("hoa"));
    world.fields.hostile.set([0, 1]);
    world.fields.remainingRatio.set([0.1, 1]);
    const engine = new RenderEngine();
    draw(engine, 0, world);
    const { playerFields, groundMarkers } = engine.mobs;

    expect(hexOf(attribute(playerFields.batch, "instanceEdge", 0))).toBe(
      "#481D21",
    );
    expect(hexOf(attribute(playerFields.batch, "instanceCore", 0))).toBe(
      "#FFE4A3",
    );
    expect(hexOf(attribute(groundMarkers.batch, "instanceCore", 0))).toBe(
      "#FF1F5A",
    );
    expect(
      attribute(playerFields.batch, "instanceState", 0)[1],
    ).toBeCloseTo(0.1);
  });

  test("draws hostile markers above every player layer", () => {
    const { mobs } = new RenderEngine();
    const hostile = mobs.groundMarkers.batch.mesh.renderOrder;

    expect(hostile).toBeGreaterThan(mobs.playerFields.batch.mesh.renderOrder);
    expect(hostile).toBeGreaterThan(mobs.bursts.batch.mesh.renderOrder);
    expect(hostile).toBe(TRANSPARENT_LAYERS.groundMarker.renderOrder);
  });

  test("keeps chain links and flipbooks below hostile telegraphs", () => {
    const { mobs } = new RenderEngine();
    const telegraph = mobs.groundMarkers.batch.mesh;
    const outline = mobs.telegraphOutlines.batch.mesh;

    for (const { mesh } of [mobs.links.batch, mobs.flipbooks.batch]) {
      const { stencilRef } = mesh.material as Material;
      expect(stencilRef).not.toBe((telegraph.material as Material).stencilRef);
      expect(mesh.renderOrder).toBeLessThan(telegraph.renderOrder);
      expect(mesh.renderOrder).toBeLessThan(outline.renderOrder);
    }
    expect(outline.id).toBeLessThan(telegraph.id);
  });
});

describe("combat cues", () => {
  test("makes a critical hit larger and styled apart", () => {
    const engine = new RenderEngine();
    show(engine, damaged());
    show(engine, damaged({ critical: true }));
    draw(engine, 100);
    const { batch } = engine.mobs.bursts;

    expect(transform(batch, 0).scale.x).toBeGreaterThan(
      transform(batch, 1).scale.x,
    );
    expect(attribute(batch, "instanceBurst", 0)[0]).not.toBe(
      attribute(batch, "instanceBurst", 1)[0],
    );
  });

  test.each(RING_SKILLS)(
    "draws the $skillId ring at full hitbox size from the first frame",
    ({ skillId, kind, radiusSu }) => {
      const engine = new RenderEngine();
      show(
        engine,
        kind === "buff"
          ? {
              type: "buffStarted",
              skillId: skillId as BuffSkillId,
              radiusScale: 1,
            }
          : castEvent(skillId),
      );
      draw(engine, 0);

      expect(transform(engine.mobs.bursts.batch, 0).scale.x).toBeCloseTo(
        suToWorldUnits(radiusSu!),
      );
    },
  );

  test.each(["tranPhu", "hoaVuManThien"] as const)(
    "leaves the %s zone to the player field without a hero ring",
    (skillId) => {
      const engine = new RenderEngine();
      show(engine, castEvent(skillId));
      draw(engine, 0);

      expect(engine.mobs.bursts.batch.mesh.count).toBe(0);
    },
  );

  test("keeps only the capped crit cue on low graphics", () => {
    const world = createWorldSnapshot();
    const engine = new RenderEngine();
    engine.applyMotionSettings({ graphicsQuality: "low" });
    const kill = {
      type: "enemyKilled",
      enemyUid: 1,
      kindId: "voDienTongSu",
      elite: false,
      x: 0,
      z: 0,
    } as const;
    for (const event of [damaged(), kill, damaged({ critical: true })]) {
      show(engine, event, world, 0, "low");
    }
    draw(engine, 249);
    const { batch } = engine.mobs.bursts;
    const [style, layers] = attribute(batch, "instanceBurst", 0);

    expect(batch.mesh.count).toBe(1);
    expect(style).toBe(VFX_STYLES.indexOf("crit"));
    expect(layers).toBe(1);
    draw(engine, 250);
    expect(batch.mesh.count).toBe(0);
  });

  test("shatters a broken shield with a 110 su pulse", () => {
    const engine = new RenderEngine();
    show(engine, { type: "heroShieldBroken" });
    draw(engine, 1);
    const { batch } = engine.mobs.bursts;
    const sizes = [0, 1].map((index) => transform(batch, index).scale.x);

    expect(batch.mesh.count).toBe(2);
    expect(Math.max(...sizes)).toBeCloseTo(suToWorldUnits(110));
  });

  test("shows the new M30 element on the boss for 1.6 seconds", () => {
    const world = createWorldSnapshot();
    const enemies = addEnemies(world, [200]);
    const engine = new RenderEngine();
    show(
      engine,
      {
        type: "bossPhaseChanged",
        enemyUid: 1,
        bossId: "voDienTongSu",
        phaseIndex: 1,
        element: "thuy",
      },
      world,
    );
    enemies.x[0] = enemies.previousX[0] = 300;
    draw(engine, 1599, world);
    const { batch } = engine.mobs.bursts;
    const color = new Color();
    batch.mesh.getColorAt(0, color);

    expect(batch.mesh.count).toBe(1);
    expect(transform(batch, 0).position.x).toBeCloseTo(suToWorldUnits(300));
    expect(`#${color.getHexString().toUpperCase()}`).toBe(
      ELEMENT_VFX_PALETTES.thuy.primary,
    );
    draw(engine, 1600, world);
    expect(batch.mesh.count).toBe(0);
  });

  test("chains Liên Lôi jumps from the hero through each target", () => {
    const engine = new RenderEngine();
    show(engine, damaged({ skillId: "lienLoi", x: 100 }));
    show(engine, damaged({ skillId: "lienLoi", x: 300 }));
    show(engine, damaged({ skillId: "lienLoi", element: "kim" }));
    draw(engine, 1);
    const { batch } = engine.mobs.links;

    expect(batch.mesh.count).toBe(2);
    expect(transform(batch, 0).position.x).toBeCloseTo(suToWorldUnits(50));
    expect(transform(batch, 1).position.x).toBeCloseTo(suToWorldUnits(200));
    draw(engine, SKILL_VFX_SPECS.lienLoi.lifetimeMs);
    expect(batch.mesh.count).toBe(0);
  });

  test("tethers Liên Kết elites only within 260 su", () => {
    const world = createWorldSnapshot();
    const enemies = addEnemies(world, [0, 250]);
    enemies.affixMask[0] = affixBit("lienKet");
    const engine = new RenderEngine();

    draw(engine, 0, world);
    expect(engine.mobs.links.tethers.mesh.count).toBe(1);
    enemies.x[1] = enemies.previousX[1] = 261;
    draw(engine, 16, world);
    expect(engine.mobs.links.tethers.mesh.count).toBe(0);
  });

  test("caps player burst opacity and kill and stun pulse durations", () => {
    const engine = new RenderEngine();
    show(engine, {
      type: "enemyKilled",
      enemyUid: 1,
      kindId: "voDienTongSu",
      elite: true,
      x: 0,
      z: 0,
    });
    draw(engine, 1);
    const { batch } = engine.mobs.bursts;

    expect(batch.mesh.count).toBeGreaterThan(0);
    for (let index = 0; index < batch.mesh.count; index += 1) {
      expect(attribute(batch, "instanceBurst", index)[2]).toBeLessThanOrEqual(
        Math.fround(MAX_BURST_OPACITY),
      );
    }
    draw(engine, MAX_PLAYER_BURST_MS);
    expect(batch.mesh.count).toBe(0);
  });

  test("shows Tán Khí above an elite ahead of lower priority glyphs", () => {
    const world = createWorldSnapshot();
    const enemies = addEnemies(world, [0]);
    enemies.affixMask[0] = affixBit("tanKhi") | affixBit("hoGiap");
    enemies.flags[0] = ENTITY_FLAGS.slowed;
    const engine = new RenderEngine();
    draw(engine, 0, world);
    const { batch } = engine.mobs.statusMarkers;

    expect(batch.mesh.count).toBe(2);
    expect(attribute(batch, "instanceGlyph", 0)[0]).toBe(
      STATUS_GLYPHS.indexOf("tanKhi"),
    );
  });

  test("marks stunned, shielded and slowed enemies", () => {
    const world = createWorldSnapshot();
    const enemies = addEnemies(world, [0, 100, 200]);
    enemies.flags[0] =
      ENTITY_FLAGS.stunned | ENTITY_FLAGS.shielded | ENTITY_FLAGS.slowed;
    enemies.flags[1] = ENTITY_FLAGS.slowed;
    enemies.flags[2] = 0;
    enemies.affixMask[2] = affixBit("hoGiap");
    const engine = new RenderEngine();
    draw(engine, 0, world);
    const { batch } = engine.mobs.statusMarkers;
    const glyphs = [0, 1, 2, 3].map(
      (index) => attribute(batch, "instanceGlyph", index)[0],
    );

    expect(batch.mesh.count).toBe(4);
    expect(new Set(glyphs).size).toBe(4);
  });

  test("puts a floor marker shaped by kind under each pickup", () => {
    const world = createWorldSnapshot();
    world.pickups.count = 3;
    world.pickups.pickupKindIndex.set([0, 1, 1]);
    const engine = new RenderEngine();
    draw(engine, 0, world);
    const [xp, gold] = engine.mobs.pickups.markers;

    expect(xp!.mesh.count).toBe(1);
    expect(gold!.mesh.count).toBe(2);
    expect(xp!.mesh.geometry.getAttribute("position").count).not.toBe(
      gold!.mesh.geometry.getAttribute("position").count,
    );
  });
});

describe("reduced motion", () => {
  test("caps every effect to one layer and 250 ms", () => {
    const effects = [
      ...Object.values(SKILL_VFX_SPECS),
      ...Object.values(VFX_CUES),
    ];
    for (const { layers } of effects) {
      expect(cappedLayers(layers, true)).toBe(1);
    }
    for (const { lifetimeMs } of Object.values(SKILL_VFX_SPECS)) {
      expect(cappedLifetimeMs(lifetimeMs, true)).toBeLessThanOrEqual(250);
    }
  });

  test.each([
    { graphicsQuality: "low" },
    { graphicsQuality: "high", reducedMotion: true },
  ] as const)("applies settings %o to live effects", (settings) => {
    const world = createWorldSnapshot();
    world.pickups.count = 1;
    const engine = new RenderEngine();
    engine.applyMotionSettings(settings);
    show(engine, { type: "heroShieldBroken" });
    draw(engine, 100, world);
    const { bursts, pickups } = engine.mobs;
    const restingHeight = transform(pickups.batch, 0).position.y;

    expect(attribute(bursts.batch, "instanceBurst", 0)[1]).toBe(1);
    draw(engine, 249, world);
    expect(transform(pickups.batch, 0).position.y).toBe(restingHeight);
    draw(engine, 250, world);
    expect(bursts.batch.mesh.count).toBe(0);
  });
});

describe("draw call budget", () => {
  test("stays within budget with every VFX batch active", () => {
    const world = createWorstCaseWorld();
    const { enemies, fields } = world;
    fields.hostile.set(fields.hostile.map((_, index) => index % 2));
    for (let index = 1; index < enemies.capacity; index += 1) {
      enemies.flags[index] = ENTITY_FLAGS.elite | ENTITY_FLAGS.slowed;
      enemies.affixMask[index] = affixBit("lienKet");
    }
    const engine = new RenderEngine();
    show(engine, damaged({ skillId: "lienLoi" }), world);
    show(engine, { type: "heroShieldBroken" }, world);
    draw(engine, 1, world);

    for (const batch of engine.mobs.batches) {
      expect(batch.mesh.visible).toBe(true);
    }
    expect(engine.perf.sample().drawCalls).toBeLessThanOrEqual(
      PERFORMANCE_TARGETS.maxDrawCalls,
    );
  });
});
