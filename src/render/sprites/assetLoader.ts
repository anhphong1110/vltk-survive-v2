import { RepeatWrapping, SRGBColorSpace, TextureLoader } from "three";
import type { IUniform, Material, Texture } from "three";

export function canLoadAssets(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof document !== "undefined" &&
    typeof Image !== "undefined" &&
    typeof fetch === "function"
  );
}

function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}assets/${path}`;
}

export class TextureSlot {
  readonly map: IUniform<Texture | null> = { value: null };
  readonly ready: IUniform<number> = { value: 0 };
  private disposed = false;

  constructor(path: string, repeating = false) {
    if (!canLoadAssets()) return;
    new TextureLoader().load(assetUrl(path), (texture) => {
      if (this.disposed) {
        texture.dispose();
        return;
      }
      texture.colorSpace = SRGBColorSpace;
      if (repeating) texture.wrapS = texture.wrapT = RepeatWrapping;
      this.map.value = texture;
      this.ready.value = 1;
    });
  }

  releaseWith(material: Material): void {
    material.addEventListener("dispose", () => {
      this.disposed = true;
      this.map.value?.dispose();
    });
  }
}

export function loadManifest<Manifest>(
  path: string,
  apply: (manifest: Manifest) => void,
): void {
  if (!canLoadAssets()) return;
  fetch(assetUrl(path))
    .then((response) => {
      if (!response.ok) throw new Error(`${response.status} ${path}`);
      return response.json() as Promise<Manifest>;
    })
    .then(apply)
    .catch((error: unknown) => console.warn("Asset manifest failed", error));
}
