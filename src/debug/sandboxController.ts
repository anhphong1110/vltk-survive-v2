import type { RenderSnapshot } from "../contracts/index.ts";
import type { SectId } from "../contracts/skills.ts";
import type { RenderEngine } from "../render/engine.ts";
import type { FrameProbe, GameShell } from "../render/shell.ts";
import { OverlayLayer } from "./overlay/overlayLayer.ts";
import { hasSectSkills, SandboxRunFactory } from "./sandboxRun.ts";
import { formatTelemetry, type TelemetryRow } from "./telemetry.ts";

export const TELEMETRY_INTERVAL_MS = 250;
const GOD_MODE_SHIELD = 1e9;

export class SandboxController implements FrameProbe {
  open = false;
  godMode = false;
  onChange: () => void = () => {};
  readonly overlays = new OverlayLayer();
  private readonly runs: SandboxRunFactory;
  private lastRefreshMs = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly shell: GameShell,
    private readonly engine: RenderEngine,
  ) {
    this.runs = new SandboxRunFactory(shell.session.content);
    engine.scene.add(this.overlays.group);
    shell.probe = this;
  }

  get active(): boolean {
    const { showHitboxes, showTelegraphs } = this.overlays;
    return this.open || this.godMode || showHitboxes || showTelegraphs;
  }

  get wave(): number {
    return this.shell.session.wave;
  }

  get waveCount(): number {
    return this.shell.session.waveCount;
  }

  get sectId(): SectId {
    return this.shell.session.sectId;
  }

  get usesFallbackSkills(): boolean {
    return !hasSectSkills(this.shell.session.content, this.sectId);
  }

  telemetry(): TelemetryRow[] {
    return formatTelemetry(this.shell.session, this.engine.perf.sample());
  }

  toggle(): void {
    this.open = !this.open;
    this.onChange();
  }

  toggleHitboxes(): void {
    this.overlays.showHitboxes = !this.overlays.showHitboxes;
    this.onChange();
  }

  toggleTelegraphs(): void {
    this.overlays.showTelegraphs = !this.overlays.showTelegraphs;
    this.onChange();
  }

  toggleGodMode(): void {
    this.godMode = !this.godMode;
    if (!this.godMode) this.shell.session.sim.snapshot.hero.shield = 0;
    this.onChange();
  }

  heal(): void {
    const { hero } = this.shell.session.sim.snapshot;
    if (hero.hp > 0) hero.hp = hero.maxHp;
    this.onChange();
  }

  jumpToWave(wave: number): void {
    this.load(this.sectId, wave);
  }

  switchSect(sectId: SectId): void {
    this.load(sectId, this.wave);
  }

  clearWave(): void {
    this.shell.session.clearWave();
    this.shell.resume();
    this.onChange();
  }

  beforeStep(): void {
    if (!this.godMode) return;
    const { hero } = this.shell.session.sim.snapshot;
    hero.hp = hero.maxHp;
    hero.shield = GOD_MODE_SHIELD;
  }

  beforeRender(snapshot: RenderSnapshot, nowMs: number): void {
    this.overlays.update(snapshot);
    if (!this.open || nowMs - this.lastRefreshMs < TELEMETRY_INTERVAL_MS) return;
    this.lastRefreshMs = nowMs;
    this.onChange();
  }

  dispose(): void {
    if (this.shell.probe === this) this.shell.probe = null;
    this.overlays.dispose();
  }

  private load(sectId: SectId, wave: number): void {
    const target = Math.min(
      this.waveCount,
      Math.max(1, Math.trunc(wave) || 1),
    );
    this.shell.loadRun(this.runs.create(sectId, target));
    this.onChange();
  }
}
