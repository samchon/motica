import { AutoMovieEngineMath } from "@automovie/engine";
import type { IAutoMovieFitRigidMeshTransform } from "@automovie/interface";

import type { IHumanFaceUnitsRegion } from "./IHumanFaceUnitsRegion";
import type { IHumanRigidMotion } from "./IHumanRigidMotion";

/**
 * The rigid motion a MakeHuman target gives HM08's lower teeth, carried onto
 * a prepared face: the teeth's rest places and their places under the target,
 * each warped as the face's targets are (`carryHumanFaceUnits`, the spline's
 * affine part turning the shift), fitted by Horn's closed-form least-squares
 * rotation and translation. It is the jaw's motion inside the target, which
 * MPFB2's `jaw` bone stands for when HM08's mandible moves.
 *
 * Reference: B. K. P. Horn, "Closed-form solution of absolute orientation
 * using unit quaternions", J. Opt. Soc. Am. A 4(4), 1987
 * (docs/sources/horn-1987-absolute-orientation.md).
 *
 * @param region HM08's region bound to the face.
 * @param name The target's name.
 * @returns The motion, metres in the skin's frame; `null` when the region has
 *   no such target.
 */
export function fitHumanFaceUnitJaw(
  region: IHumanFaceUnitsRegion,
  name: string,
): IHumanRigidMotion | null {
  const { units, warped, spline } = region;
  const target = units.targets.find((t): boolean => t.name === name);
  if (target === undefined) return null;
  const count: number = units.vertexCount - units.teethStart;
  const reference: number[] = Array.from(
    warped.subarray(3 * units.teethStart, 3 * units.vertexCount),
  );
  const moved: number[] = reference.slice();
  const a: readonly number[] = spline.linear;
  target.indices.forEach((u: number, r: number): void => {
    if (u < units.teethStart) return;
    const x: number = target.deltas[3 * r]!;
    const y: number = target.deltas[3 * r + 1]!;
    const z: number = target.deltas[3 * r + 2]!;
    const k: number = 3 * (u - units.teethStart);
    moved[k]! += a[0]! * x + a[1]! * y + a[2]! * z;
    moved[k + 1]! += a[3]! * x + a[4]! * y + a[5]! * z;
    moved[k + 2]! += a[6]! * x + a[7]! * y + a[8]! * z;
  });
  const fit: IAutoMovieFitRigidMeshTransform.IResult =
    AutoMovieEngineMath.prepareFitRigidMeshTransform(
      reference,
      Array.from({ length: count }, (_, i: number): number => i),
    )(moved);
  const { x, y, z, w } = fit.rotation;
  const c = fit.referenceCenter;
  // t = target centre - R * reference centre.
  const tx: number = 2 * (y * c.z - z * c.y);
  const ty: number = 2 * (z * c.x - x * c.z);
  const tz: number = 2 * (x * c.y - y * c.x);
  const turned: [number, number, number] = [
    c.x + w * tx + (y * tz - z * ty),
    c.y + w * ty + (z * tx - x * tz),
    c.z + w * tz + (x * ty - y * tx),
  ];
  return {
    rotation: [x, y, z, w],
    translation: [
      fit.targetCenter.x - turned[0],
      fit.targetCenter.y - turned[1],
      fit.targetCenter.z - turned[2],
    ],
  };
}
