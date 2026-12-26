import { ConeGeometry, CylinderGeometry, SphereGeometry } from "three";
import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function createFigureGeometry(): BufferGeometry {
  const parts = [
    new CylinderGeometry(0.55, 0.85, 1.3, 8).translate(0, 0.65, 0),
    new SphereGeometry(0.5, 8, 6).translate(0, 1.7, 0),
    new ConeGeometry(0.24, 0.7, 6)
      .rotateZ(-Math.PI / 2)
      .translate(0.75, 0.9, 0),
  ];
  const figure = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return figure;
}
