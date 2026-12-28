import {
  BufferAttribute,
  Color,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import type { BufferGeometry } from "three";
import { mergeParts } from "../instancing/flatShapes.ts";
import {
  ELEMENT_VFX_PALETTES,
  hexValue,
  INK_HEX,
} from "../vfx/elementPalettes.ts";
import { limitLayerToOneBlendPerPixel } from "./stencilLayer.ts";

export const RIBBON_JAG_ATTRIBUTE = "instanceJag";
export const RIBBON_MAX_OPACITY = 0.65;

export type RibbonKind = "chain" | "tether";

const SEGMENTS = 12;
const CORE_WIDTH = 0.45;
const CORE_LIFT = 0.001;
const OVER_SPRITES_DEPTH = -0.9;

const VERTEX_SHADER = `
attribute float band;
#ifdef RIBBON_CHAIN
attribute float ${RIBBON_JAG_ATTRIBUTE};
#endif
varying float vBand;
varying float vAcross;
varying vec3 vTint;

float hash(float n) {
  return fract(sin(n) * 43758.5453);
}

void main() {
  vec3 local = position;
#ifdef RIBBON_CHAIN
  if (${RIBBON_JAG_ATTRIBUTE} > 0.0) {
    float along = position.x + 0.5;
    float kink = hash(floor(along * ${SEGMENTS}.0 + 0.5) * 12.9898 + ${RIBBON_JAG_ATTRIBUTE} * 78.233);
    local.z += (kink - 0.5) * 1.6 * sin(along * 3.14159265);
  }
#endif
  vBand = band;
  vAcross = uv.y;
  vTint = instanceColor;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(local, 1.0);
  gl_Position.z = (${OVER_SPRITES_DEPTH} - band * ${CORE_LIFT}) * gl_Position.w;
}
`;

const FRAGMENT_SHADER = `
uniform vec3 uCore;
uniform vec3 uTrail;
uniform vec3 uEdge;
uniform vec3 uInk;
varying float vBand;
varying float vAcross;
varying vec3 vTint;
void main() {
#ifdef RIBBON_CHAIN
  float rim = abs(vAcross - 0.5) * 2.0;
  vec3 glow = mix(vTint, uTrail, smoothstep(0.45, 0.75, rim));
  glow = mix(glow, uEdge, smoothstep(0.75, 0.9, rim));
  gl_FragColor = vec4(mix(glow, uCore, vBand), ${RIBBON_MAX_OPACITY});
#else
  gl_FragColor = vec4(mix(uInk, vTint, vBand), 1.0);
#endif
  #include <colorspace_fragment>
}
`;

function strip(width: number, lift: number, band: number): BufferGeometry {
  const geometry = new PlaneGeometry(1, width, SEGMENTS, 1)
    .rotateX(-Math.PI / 2)
    .translate(0, lift, 0);
  const bands = new Float32Array(geometry.getAttribute("position").count);
  return geometry.setAttribute(
    "band",
    new BufferAttribute(bands.fill(band), 1),
  );
}

export function createRibbonGeometry(): BufferGeometry {
  return mergeParts([strip(CORE_WIDTH, CORE_LIFT, 1), strip(1, 0, 0)]);
}

export function createRibbonMaterial(kind: RibbonKind): ShaderMaterial {
  const defines: Record<string, string> = {};
  if (kind === "chain") defines.RIBBON_CHAIN = "";
  const material = new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    defines,
    uniforms: {
      uCore: { value: new Color(hexValue(ELEMENT_VFX_PALETTES.tho.core)) },
      uTrail: { value: new Color(hexValue(ELEMENT_VFX_PALETTES.tho.trail)) },
      uEdge: { value: new Color(hexValue(ELEMENT_VFX_PALETTES.tho.edge)) },
      uInk: { value: new Color(hexValue(INK_HEX)) },
    },
  });
  if (kind === "chain") limitLayerToOneBlendPerPixel(material, "chainLink");
  return material;
}
