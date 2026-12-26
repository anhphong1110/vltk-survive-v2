import { ShaderMaterial } from "three";
import { limitLayerToOneBlendPerPixel } from "./stencilLayer.ts";

const VERTEX_SHADER = `
varying vec2 vDisc;
void main() {
  vDisc = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = `
uniform float uOpacity;
varying vec2 vDisc;
void main() {
  float alpha = uOpacity * (1.0 - smoothstep(0.35, 1.0, length(vDisc)));
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(0.0, 0.0, 0.0, alpha);
}
`;

export function createBlobShadowMaterial(): ShaderMaterial {
  const material = new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: { uOpacity: { value: 0.45 } },
  });
  limitLayerToOneBlendPerPixel(material, "blobShadow");
  return material;
}
