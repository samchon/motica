import { Quaternion } from "three";

/**
 * Admit a quaternion with the same squared-norm tolerance as a polygon
 * pose.
 */
export function admitPolygonRotation(
  x: number,
  y: number,
  z: number,
  w: number,
  label: string,
): Quaternion {
  if (!(Math.abs(x ** 2 + y ** 2 + z ** 2 + w ** 2 - 1) <= 1e-6))
    throw new Error(`Invalid polygon rotation: ${label}`);
  return new Quaternion(x, y, z, w).normalize();
}
