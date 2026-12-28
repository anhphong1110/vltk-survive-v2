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

export const RIBBON_JAG_ATTRIBUTE = "instanceJag";

const SEGMENTS = 12;
const CORE_WIDTH = 0.45;
const CORE_LIFT = 0.001;

const VERTEX_SHADER = `
attribute float band;
attribute float ${RIBBON_JAG_ATTRIBUTE};
varying float vBand;
varying float vJag;
varying vec3 vTint;

float hash(float n) {
  return fract(sin(n) * 43758.5453);
}

void main() {
  vec3 local = position;
  float along = position.x + 0.5;
  if (${RIBBON_JAG_ATTRIBUTE} > 0.0) {
    float kink = hash(floor(along * ${SEGMENTS}.0 + 0.5) * 12.9898 + ${RIBBON_JAG_ATTRIBUTE} * 78.233);
    local.z += (kink - 0.5) * 1.6 * sin(along * 3.14159265);
  }
  vBand = band;
  vJag = ${RIBBON_JAG_ATTRIBUTE};
  vTint = instanceColor;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(local, 1.0);
}
`;

const FRAGMENT_SHADER = `
uniform vec3 uCore;
uniform vec3 uInk;
varying float vBand;
varying float vJag;
varying vec3 vTint;
void main() {
  vec3 chain = mix(vTint, uCore, vBand);
  vec3 tether = mix(uInk, vTint, vBand);
  gl_FragColor = vec4(vJag > 0.0 ? chain : tether, 1.0);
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
  return mergeParts([strip(1, 0, 0), strip(CORE_WIDTH, CORE_LIFT, 1)]);
}

export function createRibbonMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uCore: { value: new Color(hexValue(ELEMENT_VFX_PALETTES.tho.core)) },
      uInk: { value: new Color(hexValue(INK_HEX)) },
    },
    depthWrite: false,
  });
}
