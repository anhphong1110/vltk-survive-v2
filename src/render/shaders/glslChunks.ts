import { Color } from "three";

export const HAZE_HEX = 0x91ad9c;
export const TONE_MAPPED_HAZE_HEX = 0xa8bdb0;

export function hazeUniform(): { value: Color } {
  return { value: new Color(HAZE_HEX) };
}

export const EDGE_HAZE_CHUNK = `
uniform vec3 uHaze;
vec3 edgeHaze(vec3 color, vec2 ground) {
  float reach = max(abs(ground.x), abs(ground.y));
  float haze = 0.85 * smoothstep(22.0, 31.0, reach) + 0.15 * smoothstep(29.0, 32.0, reach);
  return mix(color, uHaze, haze);
}
`;

export const BAYER_CHUNK = `
float bayer4(vec2 pixel) {
  vec2 cell = mod(floor(pixel), 4.0);
  vec2 fine = mod(cell, 2.0);
  vec2 coarse = floor(cell / 2.0);
  float low = 2.0 * fine.x + 3.0 * fine.y - 4.0 * fine.x * fine.y;
  float high = 2.0 * coarse.x + 3.0 * coarse.y - 4.0 * coarse.x * coarse.y;
  return (4.0 * low + high) / 16.0;
}
`;

export const OUTPUT_CHUNK = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
