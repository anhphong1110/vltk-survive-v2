import { Color, ShaderMaterial } from "three";
import { PAPER_HEX, hexValue, INK_HEX } from "../vfx/elementPalettes.ts";
import { limitLayerToOneBlendPerPixel } from "./stencilLayer.ts";

export const RING_STYLE_ATTRIBUTE = "instanceRingStyle";
export const SHADOW_SHIFT_ATTRIBUTE = "instanceShadowShift";
export const SHADOW_SPREAD = 2.6;
export const RING_RADIUS_IN_QUAD = 2 / SHADOW_SPREAD;

const VERTEX_SHADER = `
attribute float ${RING_STYLE_ATTRIBUTE};
attribute vec2 ${SHADOW_SHIFT_ATTRIBUTE};
varying vec2 vDisc;
varying vec2 vShift;
varying float vStyle;
void main() {
  vShift = ${SHADOW_SHIFT_ATTRIBUTE};
  float grow = 1.0 + max(abs(vShift.x), abs(vShift.y));
  vDisc = position.xz * 2.0 * grow;
  vStyle = ${RING_STYLE_ATTRIBUTE};
  vec3 local = vec3(position.x * grow, position.y, position.z * grow);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(local, 1.0);
}
`;

const FRAGMENT_SHADER = `
uniform float uOpacity;
uniform float uRingRadius;
uniform vec3 uPaper;
uniform vec3 uInk;
uniform vec3 uEliteGold;
uniform vec3 uBossPaper;
varying vec2 vDisc;
varying vec2 vShift;
varying float vStyle;

float band(float distance, float centre, float halfWidth) {
  return 1.0 - step(halfWidth, abs(distance - centre));
}

void main() {
  float radial = length(vDisc);
  int style = int(vStyle + 0.5);
  vec4 ring = vec4(0.0);
  if (style == 1) {
    float ink = band(radial, uRingRadius, 0.07);
    float paper = band(radial, uRingRadius, 0.035);
    ring = vec4(mix(uInk, uPaper, paper), 0.9 * ink);
  } else if (style == 2) {
    float dash = step(0.4, fract(atan(vDisc.y, vDisc.x) * 12.0 / 6.28318530718));
    ring = vec4(uEliteGold, 0.95 * dash * band(radial, uRingRadius, 0.035));
  } else if (style == 3) {
    vec2 folded = abs(vDisc);
    float octagon = max(max(folded.x, folded.y), (folded.x + folded.y) * 0.70710678);
    float paper = max(
      band(octagon, uRingRadius * 0.97, 0.022),
      band(octagon, uRingRadius * 0.82, 0.018)
    );
    float ink = max(
      band(octagon, uRingRadius * 0.97, 0.045),
      band(octagon, uRingRadius * 0.82, 0.04)
    );
    ring = vec4(mix(uInk, uBossPaper, paper), 0.95 * ink);
  }
  float shadow = uOpacity * (1.0 - smoothstep(0.35, 1.0, length(vDisc - vShift)));
  vec4 color = ring.a > 0.0 ? ring : vec4(0.0, 0.0, 0.0, shadow);
  if (color.a < 0.01) discard;
  gl_FragColor = color;
  #include <colorspace_fragment>
}
`;

export function createBlobShadowMaterial(): ShaderMaterial {
  const material = new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uOpacity: { value: 0.45 },
      uRingRadius: { value: RING_RADIUS_IN_QUAD },
      uPaper: { value: new Color(hexValue(PAPER_HEX)) },
      uInk: { value: new Color(hexValue(INK_HEX)) },
      uEliteGold: { value: new Color(0xffd05b) },
      uBossPaper: { value: new Color(0xfff6da) },
    },
  });
  limitLayerToOneBlendPerPixel(material, "blobShadow");
  return material;
}
