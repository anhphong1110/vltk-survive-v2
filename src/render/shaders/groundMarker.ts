import { Color, ShaderMaterial } from "three";
import { TELEGRAPH_KINDS } from "../../contracts/index.ts";
import { HOSTILE_HEX, hexValue } from "../vfx/elementPalettes.ts";
import { limitLayerToOneBlendPerPixel } from "./stencilLayer.ts";

export const MARKER_EXTENT_ATTRIBUTE = "instanceExtent";
export const MARKER_STATE_ATTRIBUTE = "instanceState";
export const MARKER_EDGE_ATTRIBUTE = "instanceEdge";
export const MARKER_CORE_ATTRIBUTE = "instanceCore";
export const EXPIRING_FIELD_RATIO = 0.25;

export type MarkerAllegiance = "hostile" | "player" | "hostileOutline";

export const PLAYER_FILL_OPACITY_CAP = 0.35;
export const PLAYER_BORDER_OPACITY_CAP = 0.55;
export const OUTLINE_FLASH_PROGRESS = 0.95;
const OUTLINE_OPACITY = 0.7;

const MARKER_STYLES = {
  hostile: {
    layer: "groundMarker",
    borderWidth: 0.1,
    lining: 1,
    fillCap: 1,
    borderCap: 1,
  },
  player: {
    layer: "playerField",
    borderWidth: 0.08,
    lining: 0,
    fillCap: PLAYER_FILL_OPACITY_CAP,
    borderCap: PLAYER_BORDER_OPACITY_CAP,
  },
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

const SHAPE_CHUNK = `
varying vec2 vLocal;
varying vec4 vExtent;
varying vec3 vState;

const float HALF_PI = 1.57079632679;
const float TAU = 6.28318530718;

void markerShape(out float edge, out float reach) {
  int shape = int(vState.x + 0.5);
  float paramA = vExtent.z;
  float paramB = vExtent.w;
  float radial = length(vLocal);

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
}
`;

const FRAGMENT_SHADER = `
uniform float uBorderWidth;
uniform float uLining;
uniform float uExpiringRatio;
uniform float uFillCap;
uniform float uBorderCap;
varying vec3 vTint;
varying vec3 vEdge;
varying vec3 vCore;
${SHAPE_CHUNK}
void main() {
  float progress = vState.y;
  float isField = vState.z;
  float edge;
  float reach;
  markerShape(edge, reach);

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
  float fillAlpha = min(mix(telegraphAlpha, fieldAlpha, isField), uFillCap);
  float alpha = mix(fillAlpha, min(borderAlpha, uBorderCap), border);

  gl_FragColor = vec4(mix(vTint, borderColor, border), alpha);
  #include <colorspace_fragment>
}
`;

const OUTLINE_FRAGMENT_SHADER = `
uniform vec3 uOutline;
uniform vec3 uFlash;
${SHAPE_CHUNK}
void main() {
  float progress = vState.y;
  float edge;
  float reach;
  markerShape(edge, reach);
  float softness = max(fwidth(edge), 0.0001);
  float reachWidth = max(fwidth(reach), 0.0001);
  if (edge > 0.0) discard;

  float outline = step(-2.0 * softness, edge);
  float ring = 1.0 - step(1.5 * reachWidth, abs(reach - progress));
  if (max(outline, ring) < 0.5) discard;

  bool flash = progress >= ${OUTLINE_FLASH_PROGRESS};
  gl_FragColor = vec4(flash ? uFlash : uOutline, flash ? 1.0 : ${OUTLINE_OPACITY});
  #include <colorspace_fragment>
}
`;

function createOutlineMaterial(): ShaderMaterial {
  const material = new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: OUTLINE_FRAGMENT_SHADER,
    uniforms: {
      uOutline: { value: new Color(hexValue(HOSTILE_HEX)) },
      uFlash: { value: new Color(0xffd6e0) },
    },
    depthTest: false,
  });
  limitLayerToOneBlendPerPixel(material, "groundOutline");
  return material;
}

export function createGroundMarkerMaterial(
  allegiance: MarkerAllegiance,
): ShaderMaterial {
  if (allegiance === "hostileOutline") return createOutlineMaterial();
  const style = MARKER_STYLES[allegiance];
  const material = new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uBorderWidth: { value: style.borderWidth },
      uLining: { value: style.lining },
      uExpiringRatio: { value: EXPIRING_FIELD_RATIO },
      uFillCap: { value: style.fillCap },
      uBorderCap: { value: style.borderCap },
    },
  });
  limitLayerToOneBlendPerPixel(material, style.layer);
  return material;
}
