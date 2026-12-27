import { Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";
import { disposeModel, listMeshes } from "../assets/modelResources.ts";

const INNER_RADII = [6.5, 9, 7.2, 10.5, 6.8, 8.4, 9.8];
const OUTER_COUNT = 13;
const OUTER_MIN_RADIUS = 12;
const OUTER_RADIUS_SPAN = 10;
const GOLDEN_ANGLE = 2.399963;
const SCALE_MIN = 0.85;
const SCALE_SPAN = 0.3;
const UP = new Vector3(0, 1, 0);

function placeClump(radius: number, angle: number, index: number): Matrix4 {
  const scale = SCALE_MIN + SCALE_SPAN * ((index * 0.618034) % 1);
  return new Matrix4().compose(
    new Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius),
    new Quaternion().setFromAxisAngle(UP, index * GOLDEN_ANGLE),
    new Vector3(scale, scale, scale),
  );
}

export function bambooPlacements(): Matrix4[] {
  const inner = INNER_RADII.map((radius, index) =>
    placeClump(radius, (index / INNER_RADII.length) * Math.PI * 2 + 0.3, index),
  );
  const outer = Array.from({ length: OUTER_COUNT }, (_, index) =>
    placeClump(
      OUTER_MIN_RADIUS + OUTER_RADIUS_SPAN * ((index * 0.381966) % 1),
      (index / OUTER_COUNT) * Math.PI * 2,
      INNER_RADII.length + index,
    ),
  );
  return [...inner, ...outer];
}

export class BambooGrove {
  readonly group = new Group();
  private template: Group | undefined;

  constructor() {
    this.group.name = "bambooGrove";
  }

  attachModel(template: Group): void {
    this.template = template;
    template.updateMatrixWorld(true);
    const placements = bambooPlacements();
    const matrix = new Matrix4();
    for (const source of listMeshes(template)) {
      const clumps = new InstancedMesh(
        source.geometry,
        source.material,
        placements.length,
      );
      clumps.name = "bamboo";
      placements.forEach((placement, index) => {
        clumps.setMatrixAt(
          index,
          matrix.multiplyMatrices(placement, source.matrixWorld),
        );
      });
      this.group.add(clumps);
    }
  }

  dispose(): void {
    for (const clumps of this.group.children) {
      (clumps as InstancedMesh).dispose();
    }
    this.group.clear();
    if (this.template) disposeModel(this.template);
    this.template = undefined;
  }
}
