import { Mesh, MeshStandardMaterial } from "three";
import type { Material, Object3D } from "three";

export interface ModelInstance {
  readonly root: Object3D;
  readonly materials: readonly Material[];
}

export function listMeshes(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes;
}

function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

export function createModelInstance(template: Object3D): ModelInstance {
  const root = template.clone(true);
  const materials: Material[] = [];
  for (const mesh of listMeshes(root)) {
    const owned = materialsOf(mesh).map((material) => material.clone());
    mesh.material = Array.isArray(mesh.material) ? owned : owned[0]!;
    materials.push(...owned);
  }
  return { root, materials };
}

export function setEmissive(
  materials: readonly Material[],
  hex: number,
): void {
  for (let index = 0; index < materials.length; index += 1) {
    const material = materials[index];
    if (material instanceof MeshStandardMaterial) material.emissive.setHex(hex);
  }
}

export function disposeMaterials(materials: readonly Material[]): void {
  for (const material of materials) material.dispose();
}

export function disposeModel(template: Object3D): void {
  for (const mesh of listMeshes(template)) {
    mesh.geometry.dispose();
    for (const material of materialsOf(mesh)) {
      if (material instanceof MeshStandardMaterial) material.map?.dispose();
      material.dispose();
    }
  }
}
