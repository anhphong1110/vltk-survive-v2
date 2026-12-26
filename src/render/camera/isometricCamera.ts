import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { suToWorldUnits, worldUnitsToSu } from "../../contracts/index.ts";

export const CAMERA_FOV_DEGREES = 30;
export const CAMERA_YAW_RADIANS = Math.PI / 4;
export const CAMERA_PITCH_RADIANS = MathUtils.degToRad(50);
export const MIN_VISIBLE_HEIGHT_SU = 800;
export const MIN_VISIBLE_WIDTH_SU = 500;

export interface GroundPoint {
  x: number;
  z: number;
}

export class IsometricCamera {
  readonly camera = new PerspectiveCamera(CAMERA_FOV_DEGREES, 1, 1, 200);
  private readonly offset = new Vector3();
  private readonly target = new Vector3();
  private readonly ray = new Vector3();

  constructor() {
    this.setAspect(1);
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    const visibleHeight = Math.max(
      suToWorldUnits(MIN_VISIBLE_HEIGHT_SU),
      suToWorldUnits(MIN_VISIBLE_WIDTH_SU) / aspect,
    );
    const distance =
      visibleHeight /
      (2 * Math.tan(MathUtils.degToRad(CAMERA_FOV_DEGREES) / 2));
    const horizontal = Math.cos(CAMERA_PITCH_RADIANS) * distance;
    this.offset.set(
      Math.sin(CAMERA_YAW_RADIANS) * horizontal,
      Math.sin(CAMERA_PITCH_RADIANS) * distance,
      Math.cos(CAMERA_YAW_RADIANS) * horizontal,
    );
    this.camera.position.copy(this.offset);
    this.camera.lookAt(0, 0, 0);
    this.follow(this.target.x, this.target.z);
  }

  follow(worldX: number, worldZ: number): void {
    this.target.set(worldX, 0, worldZ);
    this.camera.position.copy(this.target).add(this.offset);
    this.camera.updateMatrixWorld();
  }

  screenToGround(ndcX: number, ndcY: number, out: GroundPoint): GroundPoint {
    const eye = this.camera.position;
    this.ray.set(ndcX, ndcY, 0.5).unproject(this.camera).sub(eye);
    const reach = -eye.y / this.ray.y;
    out.x = worldUnitsToSu(eye.x + this.ray.x * reach);
    out.z = worldUnitsToSu(eye.z + this.ray.z * reach);
    return out;
  }

  screenDirectionToGround(
    right: number,
    up: number,
    out: GroundPoint,
  ): GroundPoint {
    const sin = Math.sin(CAMERA_YAW_RADIANS);
    const cos = Math.cos(CAMERA_YAW_RADIANS);
    out.x = right * cos - up * sin;
    out.z = -right * sin - up * cos;
    return out;
  }
}
