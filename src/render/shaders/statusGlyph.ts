import { Color, ShaderMaterial } from "three";
import { hexValue, INK_HEX, PAPER_HEX } from "../vfx/elementPalettes.ts";

export const GLYPH_ATTRIBUTE = "instanceGlyph";

export const STATUS_GLYPHS = [
  "stunned",
  "shielded",
  "armored",
  "burning",
  "bleeding",
  "slowed",
] as const;
export type StatusGlyph = (typeof STATUS_GLYPHS)[number];

const GLYPH_SIZE = 0.34;

const VERTEX_SHADER = `
attribute vec2 ${GLYPH_ATTRIBUTE};
uniform float uSize;
varying vec2 vPoint;
varying float vGlyph;
void main() {
  vPoint = position.xy * 2.0;
  vGlyph = ${GLYPH_ATTRIBUTE}.x;
  vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  centre.xy += (position.xy + vec2(${GLYPH_ATTRIBUTE}.y, 0.0)) * uSize;
  gl_Position = projectionMatrix * centre;
}
`;

const FRAGMENT_SHADER = `
uniform vec3 uPaper;
uniform vec3 uInk;
varying vec2 vPoint;
varying float vGlyph;

bool star(vec2 p) {
  return sqrt(abs(p.x)) + sqrt(abs(p.y)) < 0.58;
}

bool shield(vec2 p) {
  return abs(p.x) < 0.5 && p.y < 0.5 && p.y > abs(p.x) - 0.62;
}

bool flame(vec2 p) {
  bool base = length(p - vec2(0.0, -0.22)) < 0.38;
  bool middle = p.y > -0.22 && abs(p.x) < (0.7 - p.y) * 0.4;
  bool sides = p.y > -0.22 && abs(abs(p.x) - 0.26) < (0.34 - p.y) * 0.22;
  return base || middle || sides;
}

bool drop(vec2 p) {
  return length(p) < 0.2 || (p.y > 0.0 && abs(p.x) < (0.44 - p.y) * 0.45);
}

bool chevron(vec2 p) {
  return abs(p.x) < 0.52 && abs(p.y - abs(p.x) * 0.7) < 0.11;
}

bool glyphAt(int glyph, vec2 p) {
  if (glyph == ${STATUS_GLYPHS.indexOf("stunned")}) {
    return star(p - vec2(-0.45, -0.12)) || star(p - vec2(0.0, 0.3)) || star(p - vec2(0.45, -0.12));
  }
  if (glyph == ${STATUS_GLYPHS.indexOf("shielded")}) return shield(p);
  if (glyph == ${STATUS_GLYPHS.indexOf("armored")}) return shield(p) && !shield(p * 1.7);
  if (glyph == ${STATUS_GLYPHS.indexOf("burning")}) return flame(p);
  if (glyph == ${STATUS_GLYPHS.indexOf("bleeding")}) {
    return drop(p - vec2(-0.26, 0.06)) || drop(p - vec2(0.28, -0.3));
  }
  return chevron(p - vec2(0.0, -0.42)) || chevron(p - vec2(0.0, -0.02));
}

void main() {
  if (length(vPoint) > 1.0) discard;
  vec3 color = glyphAt(int(vGlyph + 0.5), vPoint * 1.05) ? uPaper : uInk;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

export function createStatusGlyphMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uSize: { value: GLYPH_SIZE },
      uPaper: { value: new Color(hexValue(PAPER_HEX)) },
      uInk: { value: new Color(hexValue(INK_HEX)) },
    },
  });
}
