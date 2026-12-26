import { Group } from "three";
import type { RenderSnapshot } from "../../contracts/index.ts";
import { clampUnit } from "../../render/math.ts";
import { HitboxOverlay } from "./hitboxOverlay.ts";
import { TelegraphOverlay } from "./telegraphOverlay.ts";

export class OverlayLayer {
  readonly group = new Group();
  readonly hitboxes = new HitboxOverlay();
  readonly telegraphs = new TelegraphOverlay();

  constructor() {
    this.group.name = "debugOverlays";
    this.group.add(this.hitboxes.batch.lines, this.telegraphs.batch.lines);
  }

  get showHitboxes(): boolean {
    return this.hitboxes.batch.enabled;
  }

  set showHitboxes(enabled: boolean) {
    this.hitboxes.batch.enabled = enabled;
  }

  get showTelegraphs(): boolean {
    return this.telegraphs.batch.enabled;
  }

  set showTelegraphs(enabled: boolean) {
    this.telegraphs.batch.enabled = enabled;
  }

  get drawCalls(): number {
    return (
      Number(this.hitboxes.batch.lines.visible) +
      Number(this.telegraphs.batch.lines.visible)
    );
  }

  update(snapshot: RenderSnapshot): void {
    const alpha = clampUnit(snapshot.interpolation);
    if (this.showHitboxes) this.hitboxes.update(snapshot.world, alpha);
    if (this.showTelegraphs) this.telegraphs.update(snapshot.world, alpha);
  }

  dispose(): void {
    this.hitboxes.batch.dispose();
    this.telegraphs.batch.dispose();
    this.group.removeFromParent();
  }
}
