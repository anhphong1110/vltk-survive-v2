import type { Group } from "three";
import { loadModel } from "./glbCache.ts";

export interface ModelTarget {
  attachModel(template: Group): void;
}

export interface ZoneModelTargets {
  readonly hero: ModelTarget;
  readonly crossbowman: ModelTarget;
  readonly bamboo: ModelTarget;
}

const FACES_NEGATIVE_Z_YAW = -Math.PI / 2;

const MODELS = {
  hero: { file: "h1-hero.glb", height: 1.8, yaw: FACES_NEGATIVE_Z_YAW },
  crossbowman: {
    file: "z1-e03-mob.glb",
    height: 1.62,
    yaw: FACES_NEGATIVE_Z_YAW,
  },
  bamboo: { file: "z1-bamboo.glb", height: 4.5, yaw: 0 },
} as const;

export function loadZoneModels(
  targets: ZoneModelTargets,
  isDisposed: () => boolean,
): void {
  for (const key of ["hero", "crossbowman", "bamboo"] as const) {
    const { file, height, yaw } = MODELS[key];
    const url = `${import.meta.env.BASE_URL}assets/models/${file}`;
    void loadModel(url, height, yaw).then((template) => {
      if (template && !isDisposed()) targets[key].attachModel(template);
    });
  }
}
