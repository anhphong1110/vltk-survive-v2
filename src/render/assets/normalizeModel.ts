import { Box3, Group, Vector3 } from "three";
import type { Object3D } from "three";

const UP = new Vector3(0, 1, 0);

export function normalizeModel(
  content: Object3D,
  targetHeight: number,
  yawOffsetRadians = 0,
): Group {
  const bounds = new Box3().setFromObject(content);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  const scale = size.y > 0 ? targetHeight / size.y : 1;
  const fitted = new Group();
  fitted.add(content);
  fitted.scale.setScalar(scale);
  fitted.rotation.y = yawOffsetRadians;
  fitted.position
    .set(-center.x, -bounds.min.y, -center.z)
    .multiplyScalar(scale)
    .applyAxisAngle(UP, yawOffsetRadians);
  const template = new Group();
  template.add(fitted);
  return template;
}
