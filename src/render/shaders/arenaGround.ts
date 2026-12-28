import { Color, ShaderMaterial } from "three";
import { TextureSlot } from "../sprites/assetLoader.ts";
import { EDGE_HAZE_CHUNK, hazeUniform, OUTPUT_CHUNK } from "./glslChunks.ts";

export const GROUND_TILES_PER_SIDE = 12;
export const GROUND_TILE_SPAN = 4;

const VERTEX_SHADER = `
varying vec2 vGround;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vGround = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT_SHADER = `
uniform sampler2D uTile;
uniform sampler2D uTileAlt;
uniform float uTileReady;
uniform float uTileAltReady;
uniform vec3 uFallback;
uniform vec3 uFallbackAlt;
varying vec2 vGround;
${EDGE_HAZE_CHUNK}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float valueNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = smoothstep(0.0, 1.0, fract(p));
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  vec2 tileUv = vGround / ${GROUND_TILE_SPAN.toFixed(1)};
  float blend = smoothstep(0.4, 0.65, valueNoise(vGround * 0.17) * 0.7 + valueNoise(vGround * 0.61) * 0.3);
  vec3 base = uTileReady > 0.5 ? texture2D(uTile, tileUv).rgb : uFallback;
  vec3 alt = uTileAltReady > 0.5 ? texture2D(uTileAlt, tileUv).rgb : uFallbackAlt;
  gl_FragColor = vec4(edgeHaze(mix(base, alt, blend), vGround), 1.0);
  ${OUTPUT_CHUNK}
}
`;

export function createArenaGroundMaterial(): ShaderMaterial {
  const tile = new TextureSlot("ground/truc_lam_tile.webp", true);
  const tileAlt = new TextureSlot("ground/truc_lam_tile_alt.webp", true);
  const material = new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uTile: tile.map,
      uTileAlt: tileAlt.map,
      uTileReady: tile.ready,
      uTileAltReady: tileAlt.ready,
      uFallback: { value: new Color(0x2d4238) },
      uFallbackAlt: { value: new Color(0x3b5041) },
      uHaze: hazeUniform(),
    },
  });
  tile.releaseWith(material);
  tileAlt.releaseWith(material);
  return material;
}
