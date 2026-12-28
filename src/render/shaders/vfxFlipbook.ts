import { Color, ShaderMaterial } from "three";
import { TextureSlot } from "../sprites/assetLoader.ts";
import { ELEMENT_VFX_PALETTES, hexValue } from "../vfx/elementPalettes.ts";
import { limitLayerToOneBlendPerPixel } from "./stencilLayer.ts";

export const FLIPBOOK_UV_ATTRIBUTE = "instanceUvRect";
export const FLIPBOOK_MAX_OPACITY = 0.65;

const VERTEX_SHADER = `
attribute vec4 ${FLIPBOOK_UV_ATTRIBUTE};
varying vec2 vUv;
varying vec2 vLocal;
void main() {
  vLocal = position.xy * 2.0;
  vUv = ${FLIPBOOK_UV_ATTRIBUTE}.xy + uv * ${FLIPBOOK_UV_ATTRIBUTE}.zw;
  vec2 size = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
  vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  centre.xy += position.xy * size;
  centre.z += size.y * 0.5;
  gl_Position = projectionMatrix * centre;
}
`;

const FRAGMENT_SHADER = `
uniform sampler2D uAtlas;
uniform float uAtlasReady;
uniform float uOpacity;
uniform vec3 uFallback;
varying vec2 vUv;
varying vec2 vLocal;
void main() {
  float ring = 1.0 - smoothstep(0.05, 0.3, abs(length(vLocal) - 0.6));
  vec4 tex = uAtlasReady > 0.5 ? texture2D(uAtlas, vUv) : vec4(uFallback, ring);
  float alpha = tex.a * uOpacity;
  if (alpha < 0.08) discard;
  gl_FragColor = vec4(tex.rgb, alpha);
  #include <colorspace_fragment>
}
`;

export function createVfxFlipbookMaterial(): ShaderMaterial {
  const atlas = new TextureSlot("vfx/eteru_tho_flipbook.webp");
  const material = new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uAtlas: atlas.map,
      uAtlasReady: atlas.ready,
      uOpacity: { value: FLIPBOOK_MAX_OPACITY },
      uFallback: {
        value: new Color(hexValue(ELEMENT_VFX_PALETTES.tho.primary)),
      },
    },
  });
  atlas.releaseWith(material);
  limitLayerToOneBlendPerPixel(material, "vfxFlipbook");
  return material;
}
