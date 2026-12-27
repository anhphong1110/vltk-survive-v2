import { ShaderMaterial } from "three";
import { TELEGRAPH_KINDS } from "../../contracts/index.ts";
import { limitLayerToOneBlendPerPixel } from "./stencilLayer.ts";

export const MARKER_EXTENT_ATTRIBUTE = "instanceExtent";
export const MARKER_STATE_ATTRIBUTE = "instanceState";
export const MARKER_EDGE_ATTRIBUTE = "instanceEdge";
export const MARKER_CORE_ATTRIBUTE = "instanceCore";
export const EXPIRING_FIELD_RATIO = 0.25;

export type MarkerAllegiance = "hostile" | "player";

const MARKER_STYLES = {
  hostile: { layer: "groundMarker", borderWidth: 0.1, lining: 1 },
  player: { layer: "playerField", borderWidth: 0.08, lining: 0 },
} as const;

const VERTEX_SHADER = `
attribute vec4 ${MARKER_EXTENT_ATTRIBUTE};
attribute vec3 ${MARKER_STATE_ATTRIBUTE};
attribute vec3 ${MARKER_EDGE_ATTRIBUTE};
attribute vec3 ${MARKER_CORE_ATTRIBUTE};
varying vec2 vLocal;
varying vec4 vExtent;
varying vec3 vState;
varying vec3 vTint;
varying vec3 vEdge;
varying vec3 vCore;
void main() {
  vLocal = vec2(position.x, position.z) * 2.0 * ${MARKER_EXTENT_ATTRIBUTE}.xy;
  vExtent = ${MARKER_EXTENT_ATTRIBUTE};
  vState = ${MARKER_STATE_ATTRIBUTE};
  vTint = instanceColor;
  vEdge = ${MARKER_EDGE_ATTRIBUTE};
  vCore = ${MARKER_CORE_ATTRIBUTE};
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = `
uniform float uBorderWidth;
uniform float uLining;
uniform float uExpiringRatio;
varying vec2 vLocal;
varying vec4 vExtent;
varying vec3 vState;
varying vec3 vTint;
varying vec3 vEdge;
varying vec3 vCore;

const float HALF_PI = 1.57079632679;
const float TAU = 6.28318530718;

void main() {
  int shape = int(vState.x + 0.5);
  float progress = vState.y;
  float isField = vState.z;
  float paramA = vExtent.z;
  float paramB = vExtent.w;
  float radial = length(vLocal);
  float edge;
  float reach;

  if (shape == ${TELEGRAPH_KINDS.indexOf("ring")}) {
    edge = max(radial - paramB, paramA - radial);
    reach = (radial - paramA) / max(paramB - paramA, 0.0001);
  } else if (shape == ${TELEGRAPH_KINDS.indexOf("cone")}) {
    float side = clamp(abs(atan(vLocal.y, vLocal.x)) - paramB, -HALF_PI, HALF_PI);
    edge = max(radial - paramA, radial * sin(side));
    reach = radial / max(paramA, 0.0001);
  } else if (shape == ${TELEGRAPH_KINDS.indexOf("line")}) {
    vec2 outside = abs(vLocal) - vExtent.xy;
    edge = max(outside.x, outside.y);
    reach = (vLocal.x + vExtent.x) / max(2.0 * vExtent.x, 0.0001);
  } else {
    edge = radial - paramA;
    reach = radial / max(paramA, 0.0001);
  }

  float softness = max(fwidth(edge), 0.0001);
  if (edge > 0.0) discard;

  float border = smoothstep(-uBorderWidth - softness, -uBorderWidth, edge);
  bool expiring = isField > 0.5 && progress < uExpiringRatio;
  if (expiring && fract(atan(vLocal.y, vLocal.x) * 12.0 / TAU) > 0.5) border = 0.0;

  float depth = clamp((edge + uBorderWidth) / uBorderWidth, 0.0, 1.0);
  vec3 borderColor = depth > 0.66 ? vEdge : depth > 0.33 ? vCore : mix(vTint, vEdge, uLining);
  float telegraphAlpha = reach <= progress ? 0.45 : 0.16;
  float fieldAlpha = 0.24 * mix(0.35, 1.0, progress);
  float borderAlpha = mix(0.85, 0.95, uLining);
  float alpha = mix(mix(telegraphAlpha, fieldAlpha, isField), borderAlpha, border);

  gl_FragColor = vec4(mix(vTint, borderColor, border), alpha);
  #include <colorspace_fragment>
}
`;

export function createGroundMarkerMaterial(
  allegiance: MarkerAllegiance,
): ShaderMaterial {
  const { layer, borderWidth, lining } = MARKER_STYLES[allegiance];
  const material = new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uBorderWidth: { value: borderWidth },
      uLining: { value: lining },
      uExpiringRatio: { value: EXPIRING_FIELD_RATIO },
    },
  });
  limitLayerToOneBlendPerPixel(material, layer);
  return material;
}
