import { ShaderMaterial } from "three";
import { TELEGRAPH_KINDS } from "../../contracts/index.ts";
import { limitLayerToOneBlendPerPixel } from "./stencilLayer.ts";

export const MARKER_EXTENT_ATTRIBUTE = "instanceExtent";
export const MARKER_STATE_ATTRIBUTE = "instanceState";

const VERTEX_SHADER = `
attribute vec4 ${MARKER_EXTENT_ATTRIBUTE};
attribute vec3 ${MARKER_STATE_ATTRIBUTE};
varying vec2 vLocal;
varying vec4 vExtent;
varying vec3 vState;
varying vec3 vTint;
void main() {
  vLocal = vec2(position.x, position.z) * 2.0 * ${MARKER_EXTENT_ATTRIBUTE}.xy;
  vExtent = ${MARKER_EXTENT_ATTRIBUTE};
  vState = ${MARKER_STATE_ATTRIBUTE};
  vTint = instanceColor;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = `
uniform float uBorderWidth;
varying vec2 vLocal;
varying vec4 vExtent;
varying vec3 vState;
varying vec3 vTint;

const float HALF_PI = 1.57079632679;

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
  float telegraphAlpha = reach <= progress ? 0.45 : 0.16;
  float fieldAlpha = 0.24 * mix(0.35, 1.0, progress);
  float alpha = mix(mix(telegraphAlpha, fieldAlpha, isField), mix(0.95, 0.6, isField), border);

  gl_FragColor = vec4(vTint, alpha);
  #include <colorspace_fragment>
}
`;

export function createGroundMarkerMaterial(): ShaderMaterial {
  const material = new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: { uBorderWidth: { value: 0.07 } },
  });
  limitLayerToOneBlendPerPixel(material, "groundMarker");
  return material;
}
