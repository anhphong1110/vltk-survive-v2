import type { Group } from "three";
import { normalizeModel } from "./normalizeModel.ts";

const cache = new Map<string, Promise<Group | null>>();

export function loadModel(
  url: string,
  targetHeight: number,
  yawOffsetRadians = 0,
): Promise<Group | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  const key = `${url}|${targetHeight}|${yawOffsetRadians}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = fetchModel(url, targetHeight, yawOffsetRadians);
    cache.set(key, pending);
  }
  return pending;
}

async function fetchModel(
  url: string,
  targetHeight: number,
  yawOffsetRadians: number,
): Promise<Group | null> {
  try {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
      import("three/examples/jsm/loaders/GLTFLoader.js"),
      import("three/examples/jsm/libs/meshopt_decoder.module.js"),
    ]);
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(url);
    return normalizeModel(gltf.scene, targetHeight, yawOffsetRadians);
  } catch (error) {
    console.warn(`Model unavailable, keeping placeholder: ${url}`, error);
    return null;
  }
}
