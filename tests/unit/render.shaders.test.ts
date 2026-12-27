import { Color, ShaderLib, ShaderMaterial } from "three";
import { describe, expect, test } from "vitest";
import {
  createWorldSnapshot,
  ELEMENTS,
  PERFORMANCE_TARGETS,
} from "../../src/contracts/index.ts";
import { InstancedMobs, PerfMonitor } from "../../src/render/index.ts";
import { ProjectileBatch } from "../../src/render/instancing/projectileBatch.ts";
import { injectMobAnimation } from "../../src/render/shaders/mobAnimation.ts";
import { injectProjectileOutline } from "../../src/render/shaders/projectileOutline.ts";

function declaredAttributes(vertexShader: string): string[] {
  return [...vertexShader.matchAll(/^attribute \w+ (\w+);/gm)].map(
    (match) => match[1]!,
  );
}

function compileMobShader() {
  const shader = {
    vertexShader: ShaderLib.lambert.vertexShader,
    fragmentShader: ShaderLib.lambert.fragmentShader,
    uniforms: {},
  };
  const time = { value: 0 };
  injectMobAnimation(shader, time);
  return { shader, time };
}

describe("shaders", () => {
  test("injects mob animation into the Lambert program", () => {
    const { shader, time } = compileMobShader();
    const geometry = new InstancedMobs().enemies.batch.mesh.geometry;
    const attributes = declaredAttributes(shader.vertexShader);

    expect(shader.uniforms).toHaveProperty("uTime", time);
    expect(shader.vertexShader).toContain("transformed.y *= squash");
    expect(shader.fragmentShader).toContain("varying vec3 vGlow;");
    expect(shader.fragmentShader).toContain("totalEmissiveRadiance += vGlow;");
    expect(attributes).toHaveLength(2);
    for (const name of attributes) {
      expect(geometry.getAttribute(name)).toBeDefined();
    }
  });

  test("declares only uniforms and attributes that are provided", () => {
    const mobs = new InstancedMobs();
    for (const batch of [
      mobs.shadows.batch,
      mobs.groundMarkers.batch,
      mobs.playerFields.batch,
      mobs.bursts.batch,
      mobs.statusMarkers.batch,
    ]) {
      const material = batch.mesh.material as ShaderMaterial;
      expect(material).toBeInstanceOf(ShaderMaterial);
      const source = material.vertexShader + material.fragmentShader;
      for (const [, name] of source.matchAll(/^uniform \w+ (\w+);/gm)) {
        expect(material.uniforms).toHaveProperty(name!);
      }
      for (const name of declaredAttributes(material.vertexShader)) {
        expect(batch.mesh.geometry.getAttribute(name)).toBeDefined();
      }
      expect(source).not.toContain("undefined");
      expect(source).not.toContain("== -1");
    }
  });
});

describe("projectile outline", () => {
  test("injects a hull outline whose attributes the batch provides", () => {
    const shader = {
      vertexShader: ShaderLib.basic.vertexShader,
      fragmentShader: ShaderLib.basic.fragmentShader,
      uniforms: {},
    };
    injectProjectileOutline(shader);
    const { geometry } = new ProjectileBatch().batch.mesh;

    expect(shader.uniforms).toHaveProperty("uOutlineColor");
    expect(shader.vertexShader).toContain("transformed *= mix(1.0,");
    expect(shader.fragmentShader).toContain("uOutlineColor, vHull");
    for (const name of declaredAttributes(shader.vertexShader)) {
      expect(geometry.getAttribute(name)).toBeDefined();
    }
  });

  test("outlines only Hỏa ally projectiles around a light core", () => {
    const { projectiles } = createWorldSnapshot();
    const fire = ELEMENTS.indexOf("hoa");
    projectiles.count = 3;
    projectiles.elementIndex.set([fire, fire, ELEMENTS.indexOf("tho")]);
    projectiles.hostile.set([0, 1, 0]);
    const projectileBatch = new ProjectileBatch();
    projectileBatch.update(projectiles, 1);
    const { mesh } = projectileBatch.batch;
    const outline = mesh.geometry.getAttribute("instanceOutline").array;
    const core = new Color();
    mesh.getColorAt(0, core);

    expect([...outline.slice(0, 3)]).toEqual([1, 0, 0]);
    expect(core.getHex()).toBe(0xffe4a3);
  });
  test("skips invisible passive carriers and keeps visible ones", () => {
    const { projectiles } = createWorldSnapshot();
    projectiles.count = 3;
    projectiles.passive.set([1, 1, 0]);
    projectiles.radius.set([0, 20, 8]);
    projectiles.elementIndex.set([0, ELEMENTS.indexOf("hoa"), 0]);
    const projectileBatch = new ProjectileBatch();
    projectileBatch.update(projectiles, 1);
    const { mesh } = projectileBatch.batch;
    const outline = mesh.geometry.getAttribute("instanceOutline").array;

    expect(mesh.count).toBe(2);
    expect([...outline.slice(0, 2)]).toEqual([1, 0]);
  });
});

function monitorWithFrames(durations: number[], drawCalls = 10): PerfMonitor {
  const monitor = new PerfMonitor(100);
  let now = 0;
  monitor.recordFrame(now, drawCalls, 0, 0);
  for (const duration of durations) {
    now += duration;
    monitor.recordFrame(now, drawCalls, 0, 0);
  }
  return monitor;
}

describe("PerfMonitor", () => {
  test("reports current, average and p95 frame rates", () => {
    const durations = [...Array<number>(94).fill(10), ...Array(6).fill(40)];
    const stats = monitorWithFrames(durations).sample();

    expect(stats.sampledFrames).toBe(100);
    expect(stats.currentFps).toBeCloseTo(25);
    expect(stats.averageFps).toBeCloseTo(100000 / 1180);
    expect(stats.p95FrameMs).toBeCloseTo(40);
    expect(stats.p95Fps).toBeCloseTo(25);
    expect(stats.meetsDesktopFps).toBe(false);
    expect(stats.meetsMobileFps).toBe(false);
  });

  test("separates desktop and mobile frame budgets", () => {
    const smooth = monitorWithFrames(Array(30).fill(1000 / 60)).sample();
    const slower = monitorWithFrames(Array(30).fill(25)).sample();

    expect(smooth.meetsDesktopFps).toBe(true);
    expect(slower.meetsDesktopFps).toBe(false);
    expect(slower.meetsMobileFps).toBe(true);
  });

  test("keeps a rolling window and ignores suspended gaps", () => {
    const durations = [...Array(50).fill(50), 5000, ...Array(100).fill(10)];
    const stats = monitorWithFrames(durations).sample();

    expect(stats.sampledFrames).toBe(100);
    expect(stats.averageFps).toBeCloseTo(100);
  });

  test("flags draw calls over budget and handles an empty window", () => {
    const overBudget = PERFORMANCE_TARGETS.maxDrawCalls + 1;
    const monitor = monitorWithFrames([], overBudget);
    const stats = monitor.sample();

    expect(stats.drawCallsWithinBudget).toBe(false);
    expect(stats.averageFps).toBe(0);
    expect(stats.meetsMobileFps).toBe(false);
  });
});
