import type { AutoMovieQuaternionTuple } from "@automovie/interface";

/**
 * Split a jaw's turn into its clinical angles in the engine's order, twist
 * nearest the bone: `R = Rx(twist) Ry(-abduction) Rz(-flexion)`, the jaw's
 * flexion, abduction and twist axes `-z`, `-y` and `x` (Derived, from the
 * jaw joint's axes in `deriveHumanSkinSkeleton`).
 *
 * @param rotation The turn, the AutoMovie frame's quaternion.
 * @returns The flexion, abduction and twist, degrees.
 */
export function humanJawAngles(
  rotation: AutoMovieQuaternionTuple,
): [flexion: number, abduction: number, twist: number] {
  const [x, y, z, w] = rotation;
  const r00: number = 1 - 2 * (y * y + z * z);
  const r01: number = 2 * (x * y - z * w);
  const r02: number = 2 * (x * z + y * w);
  const r12: number = 2 * (y * z - x * w);
  const r22: number = 1 - 2 * (x * x + y * y);
  return [
    Math.atan2(r01, r00) * DEGREES,
    -Math.asin(Math.max(-1, Math.min(1, r02))) * DEGREES,
    Math.atan2(-r12, r22) * DEGREES,
  ];
}

const DEGREES: number = 180 / Math.PI;
