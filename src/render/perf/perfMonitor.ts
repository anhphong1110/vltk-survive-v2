import { PERFORMANCE_TARGETS } from "../../contracts/index.ts";

export const PERF_WINDOW_FRAMES = 240;

const MAX_FRAME_GAP_MS = 1000;
const VSYNC_JITTER_MS = 0.5;

export interface PerfStats {
  sampledFrames: number;
  currentFps: number;
  averageFps: number;
  p95FrameMs: number;
  p95Fps: number;
  drawCalls: number;
  triangles: number;
  activeInstances: number;
  drawCallsWithinBudget: boolean;
  meetsDesktopFps: boolean;
  meetsMobileFps: boolean;
  slowMoRatio: number;
}

export class PerfMonitor {
  private readonly frameTimes: Float32Array;
  private readonly sorted: Float32Array;
  private readonly wallSeconds: Float32Array;
  private readonly simSeconds: Float32Array;
  private simCursor = 0;
  private readonly stats: PerfStats = {
    sampledFrames: 0,
    currentFps: 0,
    averageFps: 0,
    p95FrameMs: 0,
    p95Fps: 0,
    drawCalls: 0,
    triangles: 0,
    activeInstances: 0,
    drawCallsWithinBudget: true,
    meetsDesktopFps: false,
    meetsMobileFps: false,
    slowMoRatio: 1,
  };
  private frameCount = 0;
  private cursor = 0;
  private lastFrameMs = 0;
  private lastTimestampMs = Number.NaN;

  constructor(windowFrames = PERF_WINDOW_FRAMES) {
    this.frameTimes = new Float32Array(windowFrames);
    this.sorted = new Float32Array(windowFrames);
    this.wallSeconds = new Float32Array(windowFrames);
    this.simSeconds = new Float32Array(windowFrames);
  }

  recordSimulation(wallSeconds: number, simSeconds: number): void {
    if (!(wallSeconds > 0 && wallSeconds <= MAX_FRAME_GAP_MS / 1000)) return;
    this.wallSeconds[this.simCursor] = wallSeconds;
    this.simSeconds[this.simCursor] = simSeconds;
    this.simCursor = (this.simCursor + 1) % this.wallSeconds.length;
  }

  recordFrame(
    nowMs: number,
    drawCalls: number,
    triangles: number,
    activeInstances: number,
  ): void {
    this.stats.drawCalls = drawCalls;
    this.stats.triangles = triangles;
    this.stats.activeInstances = activeInstances;
    const elapsed = nowMs - this.lastTimestampMs;
    this.lastTimestampMs = nowMs;
    if (!(elapsed > 0 && elapsed <= MAX_FRAME_GAP_MS)) return;
    this.lastFrameMs = elapsed;
    this.frameTimes[this.cursor] = elapsed;
    this.cursor = (this.cursor + 1) % this.frameTimes.length;
    this.frameCount = Math.min(this.frameCount + 1, this.frameTimes.length);
  }

  sample(): Readonly<PerfStats> {
    const stats = this.stats;
    const count = this.frameCount;
    stats.sampledFrames = count;
    stats.slowMoRatio = this.slowMoRatio();
    stats.drawCallsWithinBudget =
      stats.drawCalls <= PERFORMANCE_TARGETS.maxDrawCalls;
    if (count === 0) {
      stats.currentFps = stats.averageFps = 0;
      stats.p95FrameMs = stats.p95Fps = 0;
      stats.meetsDesktopFps = stats.meetsMobileFps = false;
      return stats;
    }
    let total = 0;
    for (let index = 0; index < count; index += 1) {
      total += this.frameTimes[index]!;
    }
    stats.currentFps = 1000 / this.lastFrameMs;
    stats.averageFps = (1000 * count) / total;
    stats.p95FrameMs = this.percentile95(count);
    stats.p95Fps = 1000 / stats.p95FrameMs;
    stats.meetsDesktopFps = this.meetsFps(PERFORMANCE_TARGETS.minDesktopFps);
    stats.meetsMobileFps = this.meetsFps(PERFORMANCE_TARGETS.minMobileFps);
    return stats;
  }

  reset(): void {
    this.frameCount = 0;
    this.cursor = 0;
    this.lastTimestampMs = Number.NaN;
    this.wallSeconds.fill(0);
    this.simSeconds.fill(0);
    this.simCursor = 0;
  }

  private slowMoRatio(): number {
    let wall = 0;
    let sim = 0;
    for (let index = 0; index < this.wallSeconds.length; index += 1) {
      wall += this.wallSeconds[index]!;
      sim += this.simSeconds[index]!;
    }
    return sim > 0 ? wall / sim : 1;
  }

  private meetsFps(targetFps: number): boolean {
    return this.stats.p95FrameMs <= 1000 / targetFps + VSYNC_JITTER_MS;
  }

  private percentile95(count: number): number {
    this.sorted.set(this.frameTimes);
    this.sorted.fill(Number.POSITIVE_INFINITY, count);
    this.sorted.sort();
    return this.sorted[Math.ceil(count * 0.95) - 1]!;
  }
}
