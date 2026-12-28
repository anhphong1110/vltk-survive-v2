import { NormalBlending, ShaderMaterial } from "three";
import { ELEMENTS } from "../../contracts/index.ts";
import { createSkinColors } from "../instancing/palette.ts";
import {
  ELEMENT_VFX_PALETTES,
  SKILL_PALETTE_OVERRIDES,
} from "../vfx/elementPalettes.ts";
import { ELEMENT_SHAPES, VFX_STYLES } from "../vfx/vfxTypes.ts";
import { limitLayerToOneBlendPerPixel } from "./stencilLayer.ts";

export const BURST_ATTRIBUTE = "instanceBurst";
export const SECTOR_ATTRIBUTE = "instanceSector";

const VERTEX_SHADER = `
attribute vec4 ${BURST_ATTRIBUTE};
attribute float ${SECTOR_ATTRIBUTE};
varying vec2 vLocal;
varying vec4 vBurst;
varying vec3 vTint;
varying float vSector;
void main() {
  vLocal = position.xz;
  vBurst = ${BURST_ATTRIBUTE};
  vSector = ${SECTOR_ATTRIBUTE};
  vTint = instanceColor;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const PALETTE_SIZE = ELEMENTS.length + SKILL_PALETTE_OVERRIDES.length;
const OVERRIDE_SHAPE = ELEMENT_SHAPES.indexOf("bolt");

const FRAGMENT_SHADER = `
uniform vec3 uCore[${PALETTE_SIZE}];
uniform vec3 uEdge[${PALETTE_SIZE}];
uniform vec3 uTrail[${PALETTE_SIZE}];
uniform float uShape[${PALETTE_SIZE}];
varying vec2 vLocal;
varying vec4 vBurst;
varying vec3 vTint;
varying float vSector;

const float TAU = 6.28318530718;

float notch(int shape, float turn) {
  if (shape == ${ELEMENT_SHAPES.indexOf("diamond")}) return abs(sin(turn * TAU * 2.0));
  if (shape == ${ELEMENT_SHAPES.indexOf("leaf")}) return abs(sin(turn * TAU));
  if (shape == ${ELEMENT_SHAPES.indexOf("drop")}) return 0.5 + 0.5 * sin(turn * TAU * 8.0);
  if (shape == ${ELEMENT_SHAPES.indexOf("flame")}) return fract(turn * 3.0);
  return abs(fract(turn * 8.0) * 2.0 - 1.0);
}

void main() {
  int style = int(vBurst.x + 0.5);
  float layers = vBurst.y;
  float alpha = vBurst.z;
  int element = int(vBurst.w + 0.5);
  float radial = length(vLocal);
  float turn = atan(vLocal.y, vLocal.x) / TAU + 0.5;
  float outer = 1.0;
  if (style == ${VFX_STYLES.indexOf("ring")} || style == ${VFX_STYLES.indexOf("crit")}) {
    outer -= 0.045 * notch(int(uShape[element] + 0.5), turn);
  }
  float depth = outer - radial;
  if (depth < 0.0) discard;
  float offAxis = abs(atan(vLocal.y, vLocal.x));
  if (vSector > 0.0 && offAxis > vSector) discard;
  bool sectorSide = vSector > 0.0 && radial * sin(min(vSector - offAxis, 1.57)) < 0.04;
  if (style == ${VFX_STYLES.indexOf("shatter")} && fract(turn * 6.0) > 0.66) discard;

  vec3 core = uCore[element];
  vec3 edge = uEdge[element];
  vec3 trail = uTrail[element];
  vec3 color;

  if (sectorSide) {
    color = vTint;
  } else if (style == ${VFX_STYLES.indexOf("crit")}) {
    bool spike = radial > 0.4 && abs(fract(turn * 8.0) - 0.5) < 0.09;
    if (depth < 0.05) color = edge;
    else if (depth < 0.12) color = vTint;
    else if (depth < 0.36 || spike) color = core;
    else discard;
  } else if (style == ${VFX_STYLES.indexOf("swap")}) {
    if (depth < 0.05) color = edge;
    else if (depth < 0.28) color = vTint;
    else if (depth < 0.36) color = core;
    else if (depth < 0.4) color = edge;
    else if (layers > 1.5 && depth > 0.48 && depth < 0.56) color = vTint;
    else discard;
  } else {
    if (depth < 0.06) color = edge;
    else if (depth < 0.18) color = vTint;
    else if (depth < 0.26) color = core;
    else if (layers > 1.5 && depth > 0.32 && depth < 0.42) {
      color = trail;
      alpha *= 0.65;
    } else if (layers > 2.5 && depth > 0.48 && depth < 0.62 && fract(turn * 16.0) < 0.3) {
      color = core;
      alpha *= 0.8;
    } else discard;
  }

  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}
`;

export function createBurstMaterial(): ShaderMaterial {
  const material = new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    blending: NormalBlending,
    uniforms: {
      uCore: { value: createSkinColors("core") },
      uEdge: { value: createSkinColors("edge") },
      uTrail: { value: createSkinColors("trail") },
      uShape: {
        value: [
          ...ELEMENTS.map((element) =>
            ELEMENT_SHAPES.indexOf(ELEMENT_VFX_PALETTES[element].shape),
          ),
          ...SKILL_PALETTE_OVERRIDES.map(() => OVERRIDE_SHAPE),
        ],
      },
    },
  });
  limitLayerToOneBlendPerPixel(material, "burst");
  return material;
}
