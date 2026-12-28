import { Color, Scene, Vector3 } from "three";
import type { Camera } from "three";
import { suToWorldUnits } from "../contracts/index.ts";
import type { RenderSnapshot, SettingsSave } from "../contracts/index.ts";
import { IsometricCamera } from "./camera/isometricCamera.ts";
import { InstancedMobs } from "./instancedMobs.ts";
import { clampUnit, interpolate } from "./math.ts";
import { DrawCallEstimator } from "./perf/drawCallEstimator.ts";
import { PerfMonitor } from "./perf/perfMonitor.ts";
import { Arena, ARENA_BACKGROUND_HEX } from "./scene/arena.ts";
import { HeroAvatar } from "./scene/heroAvatar.ts";
import type { FlipbookSkill } from "./vfx/flipbookFrames.ts";
import type { VfxCue } from "./vfx/vfxTypes.ts";

export const PIXEL_RATIO_CAPS = { desktop: 2, mobile: 1.5 } as const;

export interface FrameRenderer {
  readonly info: {
    readonly render: { readonly calls: number; readonly triangles: number };
  };
  setPixelRatio(ratio: number): void;
  setSize(width: number, height: number, updateStyle?: boolean): void;
  render(scene: Scene, camera: Camera): void;
  dispose(): void;
}

export interface RenderEngineOptions {
  readonly renderer?: FrameRenderer;
  readonly pixelRatioCap?: number;
}

export class RenderEngine {
  readonly scene = new Scene();
  readonly isometric = new IsometricCamera();
  private readonly heroPosition = { value: new Vector3() };
  readonly arena = new Arena(this.heroPosition);
  readonly hero = new HeroAvatar(this.heroPosition);
  readonly mobs = new InstancedMobs(this.heroPosition);
  readonly perf = new PerfMonitor();
  private readonly renderer: FrameRenderer | undefined;
  private readonly pixelRatioCap: number;
  private readonly estimator = new DrawCallEstimator();
  private readonly disposers: (() => void)[] = [];
  private readonly viewport = { width: 0, height: 0, pixelRatio: 1 };
  private resizePending = false;
  private disposed = false;

  constructor(options: RenderEngineOptions = {}) {
    this.renderer = options.renderer;
    this.pixelRatioCap = options.pixelRatioCap ?? PIXEL_RATIO_CAPS.desktop;
    this.scene.background = new Color(ARENA_BACKGROUND_HEX);
    this.scene.add(this.arena.group, this.hero.mesh, this.mobs.group);
  }

  resize(width: number, height: number, devicePixelRatio: number): void {
    if (width <= 0 || height <= 0) return;
    this.viewport.width = width;
    this.viewport.height = height;
    this.viewport.pixelRatio = Math.min(devicePixelRatio, this.pixelRatioCap);
    this.resizePending = true;
  }

  render(snapshot: RenderSnapshot, nowMs: number): void {
    if (this.disposed) return;
    this.applyResizeBeforeDraw();
    this.updateScene(snapshot, nowMs);
    this.renderer?.render(this.scene, this.isometric.camera);
    this.recordPerformance(nowMs);
  }

  spawnBurst(
    xSu: number,
    zSu: number,
    radiusSu: number,
    elementIndex: number,
    nowMs: number,
    durationMs?: number,
    cue?: VfxCue,
    followUid?: number,
  ): void {
    this.mobs.bursts.spawn(
      xSu,
      zSu,
      radiusSu,
      elementIndex,
      nowMs,
      durationMs,
      cue,
      followUid,
    );
  }

  spawnSector(
    xSu: number,
    zSu: number,
    radiusSu: number,
    elementIndex: number,
    nowMs: number,
    durationMs: number,
    cue: VfxCue,
    facingRadians: number,
    halfAngleRadians: number,
  ): void {
    this.mobs.bursts.spawnSector(
      xSu,
      zSu,
      radiusSu,
      elementIndex,
      nowMs,
      durationMs,
      cue,
      facingRadians,
      halfAngleRadians,
    );
  }

  spawnFlipbook(
    skill: FlipbookSkill,
    xSu: number,
    zSu: number,
    radiusSu: number,
    nowMs: number,
    startDelayMs?: number,
  ): void {
    this.mobs.flipbooks.spawn(skill, xSu, zSu, radiusSu, nowMs, startDelayMs);
  }

  chainHit(
    xSu: number,
    zSu: number,
    originXSu: number,
    originZSu: number,
    tick: number,
    nowMs: number,
  ): void {
    this.mobs.links.chainHit(xSu, zSu, originXSu, originZSu, tick, nowMs);
  }

  applyMotionSettings(
    settings: Pick<SettingsSave, "graphicsQuality" | "reducedMotion">,
  ): void {
    this.arena.setPropsVisible(settings.graphicsQuality !== "low");
    this.mobs.setReducedMotion(
      settings.reducedMotion === true || settings.graphicsQuality === "low",
    );
  }

  addDisposer(disposer: () => void): void {
    this.disposers.push(disposer);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const disposer of this.disposers) disposer();
    this.disposers.length = 0;
    this.mobs.dispose();
    this.hero.dispose();
    this.arena.dispose();
    this.renderer?.dispose();
    this.scene.clear();
  }

  private applyResizeBeforeDraw(): void {
    if (!this.resizePending) return;
    this.resizePending = false;
    const { width, height, pixelRatio } = this.viewport;
    this.renderer?.setPixelRatio(pixelRatio);
    this.renderer?.setSize(width, height, false);
    this.isometric.setAspect(width / height);
  }

  private updateScene(snapshot: RenderSnapshot, nowMs: number): void {
    const { world } = snapshot;
    const alpha = clampUnit(snapshot.interpolation);
    const heroX = suToWorldUnits(
      interpolate(world.hero.previousX, world.hero.x, alpha),
    );
    const heroZ = suToWorldUnits(
      interpolate(world.hero.previousZ, world.hero.z, alpha),
    );
    this.isometric.follow(heroX, heroZ);
    this.hero.update(world.hero, heroX, heroZ, nowMs);
    this.mobs.update(world, alpha, nowMs, this.hero.mesh);
  }

  private recordPerformance(nowMs: number): void {
    let drawCalls: number;
    let triangles: number;
    if (this.renderer) {
      ({ calls: drawCalls, triangles } = this.renderer.info.render);
    } else {
      ({ drawCalls, triangles } = this.estimator.measure(this.scene));
    }
    this.perf.recordFrame(
      nowMs,
      drawCalls,
      triangles,
      this.mobs.countActiveInstances(),
    );
  }
}
