import {
  BufferAttribute,
  BufferGeometry,
  Color,
  MeshBasicMaterial,
  OctahedronGeometry,
} from "three";
import type { WebGLProgramParametersWithUniforms } from "three";
import { ELEMENT_VFX_PALETTES, hexValue } from "../vfx/elementPalettes.ts";

export const PROJECTILE_OUTLINE_ATTRIBUTE = "instanceOutline";
export const ALLY_FIRE_OUTLINE_HEX = hexValue(ELEMENT_VFX_PALETTES.hoa.edge);

const HULL_ATTRIBUTE = "hull";
const HULL_SCALE = 1.4;

const VERTEX_DECLARATIONS = `
attribute float ${HULL_ATTRIBUTE};
attribute float ${PROJECTILE_OUTLINE_ATTRIBUTE};
varying float vHull;
`;

const VERTEX_COLLAPSE = `
vHull = ${HULL_ATTRIBUTE};
transformed *= mix(1.0, ${PROJECTILE_OUTLINE_ATTRIBUTE}, ${HULL_ATTRIBUTE});
`;

const FRAGMENT_DECLARATIONS = `
uniform vec3 uOutlineColor;
varying float vHull;
`;

export function createOutlinedOctahedron(): BufferGeometry {
  const core = new OctahedronGeometry(1);
  const shape = core.getAttribute("position").array;
  const vertexCount = shape.length / 3;
  const positions = new Float32Array(shape.length * 2);
  const hull = new Float32Array(vertexCount * 2);
  positions.set(shape);
  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    const corner = vertex % 3;
    const mirrored = corner === 0 ? vertex : vertex + (corner === 1 ? 1 : -1);
    for (let axis = 0; axis < 3; axis += 1) {
      positions[shape.length + vertex * 3 + axis] =
        shape[mirrored * 3 + axis]! * HULL_SCALE;
    }
    hull[vertexCount + vertex] = 1;
  }
  core.dispose();
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute(HULL_ATTRIBUTE, new BufferAttribute(hull, 1));
  return geometry;
}

export function injectProjectileOutline(
  shader: Pick<
    WebGLProgramParametersWithUniforms,
    "vertexShader" | "fragmentShader" | "uniforms"
  >,
): void {
  shader.uniforms.uOutlineColor = {
    value: new Color(ALLY_FIRE_OUTLINE_HEX),
  };
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>${VERTEX_DECLARATIONS}`)
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>${VERTEX_COLLAPSE}`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>${FRAGMENT_DECLARATIONS}`)
    .replace(
      "#include <color_fragment>",
      "#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uOutlineColor, vHull);",
    );
}

export function createProjectileMaterial(): MeshBasicMaterial {
  const material = new MeshBasicMaterial();
  material.onBeforeCompile = injectProjectileOutline;
  material.customProgramCacheKey = () => "projectile-outline";
  return material;
}
