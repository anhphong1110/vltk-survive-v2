import { Group } from "three";
import type { HeroSnapshot } from "../../contracts/index.ts";
import {
  createModelInstance,
  disposeMaterials,
  disposeModel,
  setEmissive,
} from "../assets/modelResources.ts";
import type { ModelInstance } from "../assets/modelResources.ts";
import { yawFromFacing } from "../math.ts";

const MOVING_THRESHOLD_SU = 0.01;
const BOB_HEIGHT = 0.07;
const BOB_RATE = 0.012;
const SWAY_RADIANS = 0.05;
const MOVE_LEAN_RADIANS = 0.1;
const DASH_LEAN_RADIANS = 0.3;
const INVULNERABLE_EMISSIVE_HEX = 0x333333;

export class HeroModel {
  readonly group = new Group();
  private template: Group | undefined;
  private instance: ModelInstance | undefined;

  constructor() {
    this.group.name = "heroModel";
  }

  get loaded(): boolean {
    return this.instance !== undefined;
  }

  attach(template: Group): void {
    this.template = template;
    this.instance = createModelInstance(template);
    this.group.add(this.instance.root);
  }

  update(
    hero: HeroSnapshot,
    worldX: number,
    worldZ: number,
    nowMs: number,
  ): void {
    if (!this.instance) return;
    const moving =
      Math.abs(hero.x - hero.previousX) + Math.abs(hero.z - hero.previousZ) >
      MOVING_THRESHOLD_SU;
    const stride = moving ? Math.sin(nowMs * BOB_RATE) : 0;
    this.group.position.set(worldX, Math.abs(stride) * BOB_HEIGHT, worldZ);
    this.group.rotation.y = yawFromFacing(hero.facingRadians);
    let lean = moving ? MOVE_LEAN_RADIANS : 0;
    if (hero.dashing) lean = DASH_LEAN_RADIANS;
    this.instance.root.rotation.set(stride * SWAY_RADIANS, 0, -lean);
    setEmissive(
      this.instance.materials,
      hero.invulnerable ? INVULNERABLE_EMISSIVE_HEX : 0,
    );
  }

  dispose(): void {
    if (this.instance) disposeMaterials(this.instance.materials);
    if (this.template) disposeModel(this.template);
    this.instance = this.template = undefined;
    this.group.clear();
  }
}
