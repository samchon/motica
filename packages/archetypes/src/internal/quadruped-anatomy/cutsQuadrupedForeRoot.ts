import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { IQuadrupedForeAttachment } from "./IQuadrupedForeAttachment";
import type { IQuadrupedRootCircle } from "./IQuadrupedRootCircle";
import { QUADRUPED_SCAPULA_RANGE } from "./QUADRUPED_SCAPULA_RANGE";

/**
 * Cut a sagittal foreleg's root course at the boundary of its reachable set.
 *
 * A point on an angle limit moves along a circle. Turning its parent about
 * a second pivot sweeps the circle between two rotated copies and its inner
 * and outer tangency circles. In the interior of all three angles the
 * endpoint Jacobian can lose rank only when the bars are collinear. Their
 * collinear cases are included in the two-link reach bounds. Return the
 * vertical line's intersections with these circles, or a horizontal line's
 * intersections when the root height is fixed. For an unloaded swing whose
 * fore-aft aim can move, project the circles onto the root-height axis. Some
 * cuts are on the opposite bend branch, so the caller tests each interval.
 * An output array collects the circles themselves for double support.
 */
export function cutsQuadrupedForeRoot(
  input: Omit<IQuadrupedForeAttachment, "height">,
  fixedHeight?: number | "free-swing" | IQuadrupedRootCircle[],
): number[] {
  const { joint, target, reach, upper, flexion, lowerLength } = input;
  const degree: number = AutoMovieArchetypeUnits.DEGREE;
  const bound: number = (QUADRUPED_SCAPULA_RANGE * degree) / 2;
  const rotations: readonly number[] = [-bound, bound];
  const shoulderY: number = joint.glenoid.y - joint.pivot.y;
  const shoulderZ: number = joint.glenoid.z - joint.pivot.z;
  const upperLength: number = Math.hypot(upper.y, upper.z);
  const goalY: number = target.y - joint.pivot.y;
  const goalZ: number = target.z - joint.pivot.z;
  const cuts: number[] = [];
  for (const radius of [reach.minimum, reach.maximum])
    sweep(shoulderY, shoulderZ, radius);
  for (const limit of [flexion.min, flexion.max]) {
    const angle: number = limit * degree;
    const elbowY: number = shoulderY + upper.y * Math.cos(angle) - upper.z * Math.sin(angle);
    const elbowZ: number = shoulderZ + upper.y * Math.sin(angle) + upper.z * Math.cos(angle);
    sweep(elbowY, elbowZ, lowerLength);
    for (const radius of [reach.minimum, reach.maximum]) {
      const cosine: number = (radius * radius - upperLength * upperLength - lowerLength * lowerLength) /
        (2 * upperLength * lowerLength);
      // The radial bounds came from this triangle. Clamp only its roundoff
      // spill at the collinear limits.
      const bend: number = Math.acos(Math.max(-1, Math.min(1, cosine)));
      for (const sign of [-1, 1]) {
        const lowerAngle: number = angle + sign * bend;
        const scale: number = lowerLength / upperLength;
        const y: number = elbowY + scale * (upper.y * Math.cos(lowerAngle) - upper.z * Math.sin(lowerAngle));
        const z: number = elbowZ + scale * (upper.y * Math.sin(lowerAngle) + upper.z * Math.cos(lowerAngle));
        cut(0, 0, Math.hypot(y, z));
      }
    }
  }
  return cuts;

  /** A circle about a centre on the rotating scapular arc. */
  function sweep(y: number, z: number, radius: number): void {
    const orbit: number = Math.hypot(y, z);
    cut(0, 0, Math.abs(orbit - radius));
    cut(0, 0, orbit + radius);
    for (const turn of rotations) {
      const sine: number = Math.sin(turn);
      const cosine: number = Math.cos(turn);
      cut(y * cosine - z * sine, y * sine + z * cosine, radius);
    }
  }

  /** Cut the goal course at the circle or its vertical extent. */
  function cut(y: number, z: number, radius: number): void {
    if (Array.isArray(fixedHeight)) {
      fixedHeight.push({ y: goalY - y, z: goalZ - z, radius });
      return;
    }
    if (fixedHeight === "free-swing") {
      const centre: number = goalY - y;
      cuts.push(centre - radius, centre + radius);
      return;
    }
    const across: number = Math.abs(
      fixedHeight === undefined ? goalZ - z : goalY - fixedHeight - y,
    );
    if (across > radius) return;
    const rise: number = Math.sqrt((radius - across) * (radius + across));
    const centre: number =
      fixedHeight === undefined ? goalY - y : joint.pivot.z + z;
    cuts.push(centre - rise, centre + rise);
  }
}
