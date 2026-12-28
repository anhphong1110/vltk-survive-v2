import {
  CustomBlending,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  SrcAlphaFactor,
} from "three";
import { InstanceBatch } from "../instancing/instanceBatch.ts";
import { EDGE_HAZE_CHUNK, hazeUniform, OUTPUT_CHUNK } from "../shaders/glslChunks.ts";
import { loadManifest, TextureSlot } from "../sprites/assetLoader.ts";
import type { AtlasManifest } from "../sprites/atlasUvTable.ts";
import { placementNoise } from "./placementNoise.ts";

const DECAL_KINDS = [
  { frame: "flagstone", size: 2.4, count: 20 },
  { frame: "bamboo_leaves", size: 1.8, count: 30 },
  { frame: "moss_roots", size: 2.2, count: 16 },
] as const;

const SEAL = { frame: "ink_seal", size: 3, count: 4, radius: 20 } as const;

const DECAL_COUNT = DECAL_KINDS.reduce<number>(
  (total, kind) => total + kind.count,
  SEAL.count,
);
const DECAL_REACH = 22;
const DECAL_HEIGHT = 0.005;
const DECAL_OPACITY = 0.55;

const VERTEX_SHADER = `
attribute vec4 instanceUvRect;
varying vec2 vUv;
varying vec2 vGround;
void main() {
  vUv = instanceUvRect.xy + uv * instanceUvRect.zw;
  vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vGround = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT_SHADER = `
uniform sampler2D uAtlas;
uniform float uAtlasReady;
varying vec2 vUv;
varying vec2 vGround;
${EDGE_HAZE_CHUNK}
void main() {
  if (uAtlasReady < 0.5) discard;
  vec4 tex = texture2D(uAtlas, vUv);
  if (tex.a < 0.02) discard;
  gl_FragColor = vec4(edgeHaze(tex.rgb, vGround), tex.a * ${DECAL_OPACITY});
  ${OUTPUT_CHUNK}
}
`;

function createDecalMaterial(): ShaderMaterial {
  const atlas = new TextureSlot("ground/truc_lam_decals.webp");
  const material = new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uAtlas: atlas.map,
      uAtlasReady: atlas.ready,
      uHaze: hazeUniform(),
    },
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: SrcAlphaFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
  atlas.releaseWith(material);
  return material;
}

export class ArenaDecalsBatch {
  readonly batch = new InstanceBatch({
    name: "arenaDecals",
    geometry: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    material: createDecalMaterial(),
    capacity: DECAL_COUNT,
  });
  private readonly uvRects = this.batch.addAttribute("instanceUvRect", 4);
  private readonly frames: string[] = [];

  constructor() {
    this.batch.mesh.renderOrder = -2;
    for (const kind of DECAL_KINDS) {
      for (let n = 0; n < kind.count; n += 1) this.scatter(kind.frame, kind.size);
    }
    for (let n = 0; n < SEAL.count; n += 1) this.placeSeal(n);
    this.batch.commit(DECAL_COUNT);
    loadManifest<AtlasManifest>("ground/truc_lam_decals.json", (manifest) =>
      this.applyFrames(manifest),
    );
  }

  private scatter(frame: string, size: number): void {
    const index = this.frames.length;
    this.place(
      frame,
      size,
      (placementNoise(index, 1) * 2 - 1) * DECAL_REACH,
      (placementNoise(index, 2) * 2 - 1) * DECAL_REACH,
    );
  }

  private placeSeal(quadrant: number): void {
    const angle = ((quadrant + 0.5) * Math.PI) / 2;
    this.place(
      SEAL.frame,
      SEAL.size,
      Math.cos(angle) * SEAL.radius,
      Math.sin(angle) * SEAL.radius,
    );
  }

  private place(frame: string, size: number, x: number, z: number): void {
    const index = this.frames.length;
    this.frames.push(frame);
    this.batch.position.set(x, DECAL_HEIGHT, z);
    const scale = size * (0.8 + placementNoise(index, 3) * 0.4);
    this.batch.scale.set(scale, 1, scale);
    this.batch.yaw = placementNoise(index, 4) * Math.PI * 2;
    this.batch.write(index);
  }

  private applyFrames({ frames }: AtlasManifest): void {
    this.frames.forEach((frame, index) => {
      const rect = frames[frame];
      if (rect) this.uvRects.set(rect, index * 4);
    });
    this.batch.commit(DECAL_COUNT);
  }
}
