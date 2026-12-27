import { MeshLambertMaterial } from "three";
import type { IUniform, WebGLProgramParametersWithUniforms } from "three";
import { ENTITY_FLAGS } from "../../contracts/index.ts";

export const MOB_MOTION_ATTRIBUTE = "instanceMotion";
export const MOB_STATUS_ATTRIBUTE = "instanceStatus";

const VERTEX_DECLARATIONS = `
attribute vec4 ${MOB_MOTION_ATTRIBUTE};
attribute vec2 ${MOB_STATUS_ATTRIBUTE};
uniform float uTime;
uniform float uFlashing;
varying vec3 vGlow;
`;

const VERTEX_ANIMATION = `
float mobPhase = ${MOB_MOTION_ATTRIBUTE}.x;
float mobMoving = ${MOB_MOTION_ATTRIBUTE}.y;
float mobWindup = ${MOB_MOTION_ATTRIBUTE}.z;
float mobHitFlash = ${MOB_MOTION_ATTRIBUTE}.w;
int mobFlags = int(${MOB_STATUS_ATTRIBUTE}.x + 0.5);
float mobHpRatio = ${MOB_STATUS_ATTRIBUTE}.y;
float mobAlive = (mobFlags & ${ENTITY_FLAGS.stunned}) != 0 ? 0.0 : 1.0;

float bob = sin(uTime * mix(3.0, 9.0, mobMoving) + mobPhase) * mobAlive;
float squash = 1.0 + bob * mix(0.03, 0.08, mobMoving);
float pulse = mobWindup * (0.5 + 0.5 * uFlashing * sin(uTime * 18.0));
transformed.y *= squash * (1.0 - 0.12 * pulse);
transformed.xz *= (2.0 - squash) * (1.0 + 0.18 * pulse);
transformed.x += transformed.y * (0.18 * mobMoving - 0.22 * mobWindup);
transformed.y += abs(bob) * 0.14 * mobMoving;

vGlow = vec3(0.9) * mobHitFlash * uFlashing;
vGlow += vec3(0.8, 0.08, 0.02) * pulse;
if ((mobFlags & ${ENTITY_FLAGS.boss}) != 0) vGlow += vec3(0.3, 0.02, 0.3);
else if ((mobFlags & ${ENTITY_FLAGS.elite}) != 0) vGlow += vec3(0.28, 0.2, 0.02);
if ((mobFlags & ${ENTITY_FLAGS.shielded}) != 0) vGlow += vec3(0.12, 0.12, 0.16);
if ((mobFlags & ${ENTITY_FLAGS.slowed}) != 0) vGlow += vec3(0.0, 0.08, 0.3);
if ((mobFlags & ${ENTITY_FLAGS.burning}) != 0) vGlow += vec3(0.4, 0.14, 0.0) * (0.6 + 0.4 * uFlashing * sin(uTime * 13.0 + mobPhase));
if ((mobFlags & ${ENTITY_FLAGS.bleeding}) != 0) vGlow += vec3(0.22, 0.0, 0.02);
if (mobHpRatio < 0.3) vGlow += vec3(0.18, 0.0, 0.0) * (0.5 + 0.5 * uFlashing * sin(uTime * 7.0));
`;

const VERTEX_ANCHORS = {
  declarations: "#include <common>",
  animation: "#include <begin_vertex>",
} as const;

const FRAGMENT_ANCHOR = "#include <emissivemap_fragment>";

export function injectMobAnimation(
  shader: Pick<
    WebGLProgramParametersWithUniforms,
    "vertexShader" | "fragmentShader" | "uniforms"
  >,
  time: IUniform<number>,
  flashing: IUniform<number> = { value: 1 },
): void {
  shader.uniforms.uTime = time;
  shader.uniforms.uFlashing = flashing;
  shader.vertexShader = shader.vertexShader
    .replace(
      VERTEX_ANCHORS.declarations,
      `${VERTEX_ANCHORS.declarations}${VERTEX_DECLARATIONS}`,
    )
    .replace(
      VERTEX_ANCHORS.animation,
      `${VERTEX_ANCHORS.animation}${VERTEX_ANIMATION}`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vGlow;")
    .replace(
      FRAGMENT_ANCHOR,
      `${FRAGMENT_ANCHOR}\ntotalEmissiveRadiance += vGlow;`,
    );
}

export function createMobMaterial(
  time: IUniform<number>,
  flashing: IUniform<number>,
): MeshLambertMaterial {
  const material = new MeshLambertMaterial();
  material.onBeforeCompile = (shader) =>
    injectMobAnimation(shader, time, flashing);
  material.customProgramCacheKey = () => "mob-animation";
  return material;
}
