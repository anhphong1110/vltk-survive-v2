import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";
import type { BufferGeometry, Material } from "three";

export interface InstanceBatchOptions {
  readonly name: string;
  readonly geometry: BufferGeometry;
  readonly material: Material;
  readonly capacity: number;
  readonly tinted?: boolean;
}

const UP = new Vector3(0, 1, 0);

function createDynamicAttribute(
  capacity: number,
  itemSize: number,
): InstancedBufferAttribute {
  const attribute = new InstancedBufferAttribute(
    new Float32Array(capacity * itemSize),
    itemSize,
  );
  attribute.setUsage(DynamicDrawUsage);
  return attribute;
}

export class InstanceBatch {
  readonly mesh: InstancedMesh;
  readonly capacity: number;
  readonly position = new Vector3();
  readonly scale = new Vector3(1, 1, 1);
  yaw = 0;
  private readonly attributes: InstancedBufferAttribute[] = [];
  private readonly matrix = new Matrix4();
  private readonly rotation = new Quaternion();

  constructor(options: InstanceBatchOptions) {
    const { name, geometry, material, capacity, tinted } = options;
    this.capacity = capacity;
    this.mesh = new InstancedMesh(geometry, material, capacity);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.attributes.push(this.mesh.instanceMatrix);
    if (tinted) {
      this.mesh.instanceColor = createDynamicAttribute(capacity, 3);
      this.attributes.push(this.mesh.instanceColor);
    }
    this.commit(0);
  }

  addAttribute(name: string, itemSize: number): Float32Array {
    const attribute = createDynamicAttribute(this.capacity, itemSize);
    this.mesh.geometry.setAttribute(name, attribute);
    this.attributes.push(attribute);
    return attribute.array as Float32Array;
  }

  // Takes the transform from fields because V8 boxes float arguments.
  write(index: number): void {
    this.rotation.setFromAxisAngle(UP, this.yaw);
    this.matrix.compose(this.position, this.rotation, this.scale);
    this.matrix.toArray(this.mesh.instanceMatrix.array, index * 16);
  }

  tint(
    index: number,
    palette: Float32Array,
    paletteIndex: number,
    brightness = 1,
  ): void {
    const colors = this.mesh.instanceColor;
    if (!colors) return;
    const from = paletteIndex * 3;
    colors.setXYZ(
      index,
      palette[from]! * brightness,
      palette[from + 1]! * brightness,
      palette[from + 2]! * brightness,
    );
  }

  commit(count: number): void {
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    for (const attribute of this.attributes) attribute.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as Material).dispose();
    this.mesh.dispose();
  }
}
