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
  "tanKhi",
  "tocHanh",
  "phanTach",
  "hoaHoan",
  "hanSuong",
  "lienKet",
  "phanChan",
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

bool annulus(vec2 p, float radius, float halfWidth) {
  return abs(length(p) - radius) < halfWidth;
}

bool dispersed(vec2 p) {
  bool broken = annulus(p, 0.48, 0.1) && abs(abs(p.x) - abs(p.y)) > 0.16;
  return broken || length(p) < 0.15;
}

bool arrows(vec2 p) {
  vec2 side = vec2(p.y, -p.x);
  return chevron(side - vec2(0.0, -0.42)) || chevron(side - vec2(0.0, -0.02));
}

bool split(vec2 p) {
  return abs(p.x + 0.34) + abs(p.y) < 0.27 || abs(p.x - 0.34) + abs(p.y) < 0.27;
}

bool fireRing(vec2 p) {
  float spikes = 0.5 + 0.08 * step(0.5, fract(atan(p.y, p.x) * 8.0 / 6.28318530718));
  return annulus(p, spikes, 0.09) || length(p) < 0.2;
}

bool frost(vec2 p) {
  vec2 q = abs(p);
  bool upright = q.x < 0.08 && q.y < 0.6;
  bool diagonal = abs(dot(q, vec2(-0.5, 0.8660254))) < 0.08 && length(q) < 0.6;
  return upright || diagonal;
}

bool links(vec2 p) {
  return annulus(p - vec2(-0.22, 0.0), 0.3, 0.08) || annulus(p - vec2(0.22, 0.0), 0.3, 0.08);
}

bool shockwave(vec2 p) {
  return length(p) < 0.14 || annulus(p, 0.36, 0.07) || annulus(p, 0.62, 0.07);
}

bool glyphAt(int glyph, vec2 p) {
  if (glyph == ${STATUS_GLYPHS.indexOf("tanKhi")}) return dispersed(p);
  if (glyph == ${STATUS_GLYPHS.indexOf("tocHanh")}) return arrows(p);
  if (glyph == ${STATUS_GLYPHS.indexOf("phanTach")}) return split(p);
  if (glyph == ${STATUS_GLYPHS.indexOf("hoaHoan")}) return fireRing(p);
  if (glyph == ${STATUS_GLYPHS.indexOf("hanSuong")}) return frost(p);
  if (glyph == ${STATUS_GLYPHS.indexOf("lienKet")}) return links(p);
  if (glyph == ${STATUS_GLYPHS.indexOf("phanChan")}) return shockwave(p);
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
