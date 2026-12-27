import {
  CircleGeometry,
  MeshBasicMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
} from "three";
import type { BufferGeometry } from "three";
import {
  GEAR_RARITIES,
  MAX_ACTIVE_PICKUPS,
} from "../../contracts/index.ts";
import type { GearRarity } from "../../contracts/index.ts";
import { hexValue, INK_HEX } from "../vfx/elementPalettes.ts";
import { mergeParts, outlinedRingParts, paint } from "./flatShapes.ts";
import { InstanceBatch } from "./instanceBatch.ts";

export const XP_HEX = 0x4de3c1;
export const GOLD_HEX = 0xffcf3f;
export const RARITY_HEX: Readonly<Record<GearRarity, number>> = {
  common: 0xb7c4cc,
  uncommon: 0x73b9ff,
  rare: 0xffd05b,
  legendary: 0xe0a0ff,
};

const OUTLINE = 0.04;
const LAYER_LIFT = 0.001;
const SEAL_SIZE = 0.48;
const SEAL_GROOVE_WIDTH = 0.045;
const SEAL_GROOVE = [
  { x: 0, z: -0.14, width: 0.32, depth: SEAL_GROOVE_WIDTH },
  { x: 0.14, z: 0, width: SEAL_GROOVE_WIDTH, depth: 0.28 },
  { x: 0, z: 0.14, width: 0.32, depth: SEAL_GROOVE_WIDTH },
  { x: -0.14, z: 0.045, width: SEAL_GROOVE_WIDTH, depth: 0.19 },
  { x: -0.05, z: -0.045, width: 0.18, depth: SEAL_GROOVE_WIDTH },
] as const;

function ink(): number {
  return hexValue(INK_HEX);
}

function flat(
  geometry: BufferGeometry,
  hex: number,
  x: number,
  layer: number,
  z = 0,
): BufferGeometry {
  return paint(
    geometry.rotateX(-Math.PI / 2).translate(x, layer * LAYER_LIFT, z),
    hex,
  );
}

function disc(radius: number, x: number, hex: number): BufferGeometry[] {
  return [
    flat(new CircleGeometry(radius + OUTLINE, 20), ink(), x, 0),
    flat(new CircleGeometry(radius, 20), hex, x, 1),
  ];
}

function starGeometry(outer: number, inner: number): BufferGeometry {
  const shape = new Shape();
  for (let point = 0; point < 10; point += 1) {
    const angle = Math.PI / 2 + (point * Math.PI) / 5;
    const radius = point % 2 === 0 ? outer : inner;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (point === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  return new ShapeGeometry(shape);
}

function star(hex: number): BufferGeometry[] {
  return [
    flat(starGeometry(0.4, 0.19), ink(), 0, 0),
    flat(starGeometry(0.33, 0.15), hex, 0, 1),
  ];
}

function seal(hex: number): BufferGeometry[] {
  const outer = SEAL_SIZE + OUTLINE * 2;
  return [
    flat(new PlaneGeometry(outer, outer), ink(), 0, 0),
    flat(new PlaneGeometry(SEAL_SIZE, SEAL_SIZE), hex, 0, 1),
    ...SEAL_GROOVE.map(({ x, z, width, depth }) =>
      flat(new PlaneGeometry(width, depth), ink(), x, 2, z),
    ),
  ];
}

const RARITY_PARTS: Readonly<
  Record<GearRarity, (hex: number) => BufferGeometry[]>
> = {
  common: (hex) => disc(0.22, 0, hex),
  uncommon: (hex) => [...disc(0.13, -0.19, hex), ...disc(0.13, 0.19, hex)],
  rare: star,
  legendary: seal,
};

function xpParts(): BufferGeometry[] {
  return outlinedRingParts({
    inner: 0.2,
    outer: 0.25,
    outline: OUTLINE,
    segments: 20,
    thetaStart: 0,
    hex: XP_HEX,
    inkHex: ink(),
  });
}

function goldParts(): BufferGeometry[] {
  return [
    { inner: 0.18, outer: 0.24 },
    { inner: 0.34, outer: 0.42 },
  ].flatMap((band) =>
    outlinedRingParts({
      ...band,
      outline: OUTLINE,
      segments: 4,
      thetaStart: Math.PI / 4,
      hex: GOLD_HEX,
      inkHex: ink(),
    }),
  );
}

function markerBatch(name: string, parts: BufferGeometry[]): InstanceBatch {
  return new InstanceBatch({
    name: `${name}FloorMarkers`,
    geometry: mergeParts(parts),
    material: new MeshBasicMaterial({ vertexColors: true }),
    capacity: MAX_ACTIVE_PICKUPS,
  });
}

export function createPickupMarkerBatches(): InstanceBatch[] {
  return [
    markerBatch("xp", xpParts()),
    markerBatch("gold", goldParts()),
    ...GEAR_RARITIES.map((rarity) =>
      markerBatch(
        `${rarity}Gear`,
        RARITY_PARTS[rarity](RARITY_HEX[rarity]),
      ),
    ),
  ];
}
