import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  LineBasicMaterial,
  LineSegments,
} from "three";
import { suToWorldUnits } from "../../contracts/index.ts";

const OVERLAY_HEIGHT = 0.05;
const OVERLAY_RENDER_ORDER = 1000;
const TWO_PI = Math.PI * 2;

export function overlayColor(hex: number): Color {
  return new Color(hex);
}

export class SegmentBatch {
  readonly lines: LineSegments<BufferGeometry, LineBasicMaterial>;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly positionAttribute: BufferAttribute;
  private readonly colorAttribute: BufferAttribute;
  private vertices = 0;
  private active = false;

  constructor(
    name: string,
    private readonly capacity: number,
  ) {
    this.positions = new Float32Array(capacity * 6);
    this.colors = new Float32Array(capacity * 6);
    this.positionAttribute = new BufferAttribute(this.positions, 3);
    this.colorAttribute = new BufferAttribute(this.colors, 3);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", this.positionAttribute);
    geometry.setAttribute("color", this.colorAttribute);
    this.positionAttribute.setUsage(DynamicDrawUsage);
    this.colorAttribute.setUsage(DynamicDrawUsage);
    geometry.setDrawRange(0, 0);
    const material = new LineBasicMaterial({
      vertexColors: true,
      depthTest: false,
      transparent: true,
    });
    this.lines = new LineSegments(geometry, material);
    this.lines.name = name;
    this.lines.frustumCulled = false;
    this.lines.renderOrder = OVERLAY_RENDER_ORDER;
    this.lines.visible = false;
  }

  get enabled(): boolean {
    return this.active;
  }

  set enabled(enabled: boolean) {
    this.active = enabled;
    this.syncVisibility();
  }

  get segmentCount(): number {
    return this.vertices / 2;
  }

  begin(): void {
    this.vertices = 0;
  }

  segment(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    color: Color,
  ): void {
    if (this.vertices >= this.capacity * 2) return;
    this.vertex(fromX, fromZ, color);
    this.vertex(toX, toZ, color);
  }

  arc(
    x: number,
    z: number,
    radius: number,
    fromRadians: number,
    sweepRadians: number,
    steps: number,
    color: Color,
  ): void {
    let lastX = x + Math.cos(fromRadians) * radius;
    let lastZ = z + Math.sin(fromRadians) * radius;
    for (let step = 1; step <= steps; step += 1) {
      const angle = fromRadians + (sweepRadians * step) / steps;
      const nextX = x + Math.cos(angle) * radius;
      const nextZ = z + Math.sin(angle) * radius;
      this.segment(lastX, lastZ, nextX, nextZ, color);
      lastX = nextX;
      lastZ = nextZ;
    }
  }

  circle(
    x: number,
    z: number,
    radius: number,
    steps: number,
    color: Color,
  ): void {
    this.arc(x, z, radius, 0, TWO_PI, steps, color);
  }

  commit(): void {
    this.lines.geometry.setDrawRange(0, this.vertices);
    this.upload(this.positionAttribute);
    this.upload(this.colorAttribute);
    this.syncVisibility();
  }

  dispose(): void {
    this.lines.removeFromParent();
    this.lines.geometry.dispose();
    this.lines.material.dispose();
  }

  private upload(attribute: BufferAttribute): void {
    attribute.clearUpdateRanges();
    if (this.vertices === 0) return;
    attribute.addUpdateRange(0, this.vertices * 3);
    attribute.needsUpdate = true;
  }

  private syncVisibility(): void {
    this.lines.visible = this.active && this.vertices > 0;
  }

  private vertex(x: number, z: number, color: Color): void {
    const offset = this.vertices * 3;
    this.positions[offset] = suToWorldUnits(x);
    this.positions[offset + 1] = OVERLAY_HEIGHT;
    this.positions[offset + 2] = suToWorldUnits(z);
    this.colors[offset] = color.r;
    this.colors[offset + 1] = color.g;
    this.colors[offset + 2] = color.b;
    this.vertices += 1;
  }
}
