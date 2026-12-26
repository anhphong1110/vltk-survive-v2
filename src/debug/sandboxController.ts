import type { HeroSnapshot, RenderSnapshot } from "../contracts/index.ts";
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
  badgePinned = false;
  onChange: () => void = () => {};
  private layer: OverlayLayer | null = null;
  private overlayDrawCalls = 0;
  private shieldedHero: HeroSnapshot | null = null;
  private savedShield = 0;
  private readonly runs: SandboxRunFactory;
  private lastRefreshMs = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly shell: GameShell,
    private readonly engine: RenderEngine,
  ) {
    this.runs = new SandboxRunFactory(shell.session.content);
    shell.probe = this;
  }

  get active(): boolean {
    return (
      this.badgePinned ||
      this.open ||
      this.godMode ||
      this.showHitboxes ||
      this.showTelegraphs
    );
  }

  get overlays(): OverlayLayer | null {
    return this.layer;
  }

  get showHitboxes(): boolean {
    return this.layer?.showHitboxes ?? false;
  }

  get showTelegraphs(): boolean {
    return this.layer?.showTelegraphs ?? false;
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
    return formatTelemetry(
      this.shell.session,
      this.engine.perf.sample(),
      this.overlayDrawCalls,
    );
  }

  toggle(): void {
    this.open = !this.open;
    this.onChange();
  }

  toggleHitboxes(): void {
    this.ensureLayer().showHitboxes = !this.showHitboxes;
    this.onChange();
  }

  toggleTelegraphs(): void {
    this.ensureLayer().showTelegraphs = !this.showTelegraphs;
    this.onChange();
  }

  toggleGodMode(): void {
    this.setGodMode(!this.godMode);
  }

  setGodMode(enabled: boolean): void {
    if (enabled === this.godMode) return;
    if (enabled && this.shell.session.phase !== "fighting") return;
    this.godMode = enabled;
    if (enabled) this.shieldHero();
    else this.unshieldHero();
    this.shell.refresh();
    this.onChange();
  }

  healHero(): void {
    const { session } = this.shell;
    if (session.phase !== "fighting") return;
    session.markSandbox();
    const { hero } = session.sim.snapshot;
    hero.hp = hero.maxHp;
    this.shell.refresh();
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
    if (this.godMode) this.shieldHero();
  }

  beforeRender(snapshot: RenderSnapshot, nowMs: number): void {
    this.refreshPanel(nowMs);
    this.layer?.update(snapshot);
    this.overlayDrawCalls = this.layer?.drawCalls ?? 0;
  }

  dispose(): void {
    if (this.shell.probe === this) this.shell.probe = null;
    this.layer?.dispose();
    this.layer = null;
  }

  private refreshPanel(nowMs: number): void {
    if (!this.open || nowMs - this.lastRefreshMs < TELEMETRY_INTERVAL_MS) return;
    this.lastRefreshMs = nowMs;
    this.onChange();
  }

  private ensureLayer(): OverlayLayer {
    if (this.layer === null) {
      this.layer = new OverlayLayer();
      this.engine.scene.add(this.layer.group);
    }
    return this.layer;
  }

  private shieldHero(): void {
    const { session } = this.shell;
    session.markSandbox();
    const { hero } = session.sim.snapshot;
    if (this.shieldedHero !== hero) {
      this.shieldedHero = hero;
      this.savedShield = hero.shield;
    }
    hero.hp = hero.maxHp;
    hero.shield = GOD_MODE_SHIELD;
  }

  private unshieldHero(): void {
    const { hero } = this.shell.session.sim.snapshot;
    if (this.shieldedHero === hero) {
      hero.shield = Math.min(this.savedShield, hero.maxHp);
    }
    this.shieldedHero = null;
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
