import { ShaderMaterial } from "three";
import type { IUniform, Vector3 } from "three";
import { TextureSlot } from "../sprites/assetLoader.ts";
import {
  BAYER_CHUNK,
  EDGE_HAZE_CHUNK,
  hazeUniform,
  OUTPUT_CHUNK,
} from "./glslChunks.ts";
import {
  MOB_GLOW_CHUNK,
  MOB_MOTION_ATTRIBUTE,
  MOB_STATUS_ATTRIBUTE,
} from "./mobAnimation.ts";

export const SPRITE_UV_ATTRIBUTE = "instanceUvRect";
export const SPRITE_STYLE_ATTRIBUTE = "instanceSprite";
export const SPRITE_OUTLINE_ATTRIBUTE = "instanceOutlineColor";
export const SPRITE_FOOT_V = 0.12;

const DITHER_DISCARD_RATIO = 0.6;
export const MAX_STATUS_TINT = 0.35;

const VERTEX_SHADER = `
attribute vec4 ${SPRITE_UV_ATTRIBUTE};
attribute vec4 ${SPRITE_STYLE_ATTRIBUTE};
attribute vec3 ${SPRITE_OUTLINE_ATTRIBUTE};
#ifdef SPRITE_MOB
attribute vec4 ${MOB_MOTION_ATTRIBUTE};
attribute vec2 ${MOB_STATUS_ATTRIBUTE};
uniform float uTime;
uniform float uFlashing;
#endif
uniform vec3 uHeroPos;
uniform float uDitherRadius;
varying vec2 vUv;
varying vec4 vRect;
varying vec3 vTint;
varying vec3 vGlow;
varying vec3 vFlash;
varying vec3 vOutline;
varying vec3 vStyle;
varying vec2 vGround;
void main() {
  float size = ${SPRITE_STYLE_ATTRIBUTE}.x;
  vec3 pivot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  vec3 world = pivot + right * position.x * size + vec3(0.0, 1.0, 0.0) * position.y * size;
  vUv = vec2(mix(uv.x, 1.0 - uv.x, ${SPRITE_STYLE_ATTRIBUTE}.y), uv.y);
  vRect = ${SPRITE_UV_ATTRIBUTE};
#ifdef USE_INSTANCING_COLOR
  vTint = instanceColor;
#else
  vTint = vec3(1.0);
#endif
  vGlow = vec3(0.0);
  vFlash = vec3(${SPRITE_STYLE_ATTRIBUTE}.w);
#ifdef SPRITE_MOB
  ${MOB_GLOW_CHUNK}
  vGlow *= 0.6;
  vFlash += vec3(0.35) * mobHitFlash * uFlashing;
#endif
  vOutline = ${SPRITE_OUTLINE_ATTRIBUTE};
  float inFront = step(uHeroPos.x + uHeroPos.z + 0.001, pivot.x + pivot.z);
  float near = step(length(pivot.xz - uHeroPos.xz), uDitherRadius);
  vStyle = vec3(${SPRITE_STYLE_ATTRIBUTE}.z, inFront * near, 0.0);
  vGround = pivot.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const FRAGMENT_SHADER = `
uniform sampler2D uAtlas;
uniform float uAtlasReady;
uniform float uTexel;
varying vec2 vUv;
varying vec4 vRect;
varying vec3 vTint;
varying vec3 vGlow;
varying vec3 vFlash;
varying vec3 vOutline;
varying vec3 vStyle;
varying vec2 vGround;
${BAYER_CHUNK}
#ifdef SPRITE_HAZE
${EDGE_HAZE_CHUNK}
#endif

vec4 fallbackSprite(vec2 p) {
  float head = length((p - vec2(0.5, 0.66)) * vec2(1.0, 1.1)) - 0.11;
  float halfWidth = mix(0.19, 0.11, clamp((p.y - 0.12) / 0.45, 0.0, 1.0));
  float body = max(abs(p.x - 0.5) - halfWidth, max(0.12 - p.y, p.y - 0.57));
  float shape = min(head, body);
  if (shape > 0.0) return vec4(0.0);
  return vec4(vec3(shape > -0.025 ? 0.01 : 0.55), 1.0);
}

float neighbourAlpha(vec2 at, vec2 dx, vec2 dy) {
  vec2 reach = vec2(vStyle.x * uTexel);
  vec2 low = vRect.xy;
  vec2 high = vRect.xy + vRect.zw;
  float alpha = textureGrad(uAtlas, clamp(at + vec2(reach.x, 0.0), low, high), dx, dy).a;
  alpha = max(alpha, textureGrad(uAtlas, clamp(at - vec2(reach.x, 0.0), low, high), dx, dy).a);
  alpha = max(alpha, textureGrad(uAtlas, clamp(at + vec2(0.0, reach.y), low, high), dx, dy).a);
  return max(alpha, textureGrad(uAtlas, clamp(at - vec2(0.0, reach.y), low, high), dx, dy).a);
}

void main() {
  bool ready = uAtlasReady > 0.5 && vRect.z > 0.0;
  vec2 at = vRect.xy + vUv * vRect.zw;
  vec2 dx = dFdx(at);
  vec2 dy = dFdy(at);
  vec4 tex = ready ? texture2D(uAtlas, at) : fallbackSprite(vUv);
  if (vStyle.y > 0.5 && bayer4(gl_FragCoord.xy) < ${DITHER_DISCARD_RATIO}) discard;
#ifdef SPRITE_HAZE
  if (!ready) discard;
#endif
  vec3 color = tex.rgb * vTint;
  float glow = max(vGlow.r, max(vGlow.g, vGlow.b));
  if (glow > 0.0) {
    float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = mix(color, (vGlow / glow) * (0.2 + luminance), min(glow, ${MAX_STATUS_TINT}));
  }
  color += vFlash;
  if (tex.a < 0.5) {
    if (!ready || vStyle.x <= 0.0 || neighbourAlpha(at, dx, dy) < 0.5) discard;
    color = vOutline;
  }
#ifdef SPRITE_HAZE
  color = edgeHaze(color, vGround);
#endif
  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT_CHUNK}
}
`;

export interface SpriteMaterialOptions {
  readonly atlas: string;
  readonly atlasSize: number;
  readonly heroPosition: IUniform<Vector3>;
  readonly ditherRadius: number;
  readonly mob?: {
    readonly time: IUniform<number>;
    readonly flashing: IUniform<number>;
  };
  readonly haze?: boolean;
}

export function createSpriteMaterial(
  options: SpriteMaterialOptions,
): ShaderMaterial {
  const { atlas, atlasSize, heroPosition, ditherRadius, mob, haze } = options;
  const texture = new TextureSlot(atlas);
  const defines: Record<string, string> = {};
  if (mob) defines.SPRITE_MOB = "";
  if (haze) defines.SPRITE_HAZE = "";
  const material = new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    defines,
    uniforms: {
      uAtlas: texture.map,
      uAtlasReady: texture.ready,
      uTexel: { value: 1 / atlasSize },
      uHeroPos: heroPosition,
      uDitherRadius: { value: ditherRadius },
      uTime: mob?.time ?? { value: 0 },
      uFlashing: mob?.flashing ?? { value: 1 },
      uHaze: hazeUniform(),
    },
  });
  texture.releaseWith(material);
  return material;
}
