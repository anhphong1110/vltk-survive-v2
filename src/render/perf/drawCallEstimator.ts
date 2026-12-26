import { InstancedMesh, Mesh } from "three";
import type { BufferGeometry, Object3D } from "three";

function countTriangles(geometry: BufferGeometry): number {
  const vertices = geometry.index ?? geometry.getAttribute("position");
  return vertices.count / 3;
}

export class DrawCallEstimator {
  drawCalls = 0;
  triangles = 0;

  measure(root: Object3D): this {
    this.drawCalls = 0;
    this.triangles = 0;
    root.traverseVisible(this.visit);
    return this;
  }

  private readonly visit = (object: Object3D): void => {
    if (!(object instanceof Mesh)) return;
    const instances = object instanceof InstancedMesh ? object.count : 1;
    if (instances === 0) return;
    this.drawCalls += 1;
    this.triangles += countTriangles(object.geometry) * instances;
  };
}
