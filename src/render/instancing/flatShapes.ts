import {
  BufferAttribute,
  Color,
  PlaneGeometry,
  RingGeometry,
} from "three";
import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const LIFT = 0.001;

export function paint(geometry: BufferGeometry, hex: number): BufferGeometry {
  const { count } = geometry.getAttribute("position");
  const colors = new BufferAttribute(new Float32Array(count * 3), 3);
  const color = new Color(hex);
  for (let vertex = 0; vertex < count; vertex += 1) {
    colors.setXYZ(vertex, color.r, color.g, color.b);
  }
  return geometry.setAttribute("color", colors);
}

export function mergeParts(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

export interface OutlinedRing {
  readonly inner: number;
  readonly outer: number;
  readonly outline: number;
  readonly segments: number;
  readonly thetaStart: number;
  readonly hex: number;
  readonly inkHex: number;
}

export function outlinedRingParts(ring: OutlinedRing): BufferGeometry[] {
  const { inner, outer, outline, segments, thetaStart, hex, inkHex } = ring;
  const band = (from: number, to: number, color: number) =>
    paint(
      new RingGeometry(from, to, segments, 1, thetaStart).rotateX(
        -Math.PI / 2,
      ),
      color,
    );
  return [
    band(inner - outline, inner, inkHex),
    band(inner, outer, hex),
    band(outer, outer + outline, inkHex),
  ];
}

export function createOutlinedStrip(
  coreWidth: number,
  inkHex: number,
): BufferGeometry {
  const strip = (width: number, height: number, hex: number) =>
    paint(
      new PlaneGeometry(1, width)
        .rotateX(-Math.PI / 2)
        .translate(0, height, 0),
      hex,
    );
  return mergeParts([
    strip(1, 0, inkHex),
    strip(coreWidth, LIFT, 0xffffff),
  ]);
}
