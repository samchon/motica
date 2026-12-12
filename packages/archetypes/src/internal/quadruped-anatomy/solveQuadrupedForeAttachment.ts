import { AutoMovieEngineMath } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { IQuadrupedForeAttachment } from "./IQuadrupedForeAttachment";
import type { IQuadrupedForeSolution } from "./IQuadrupedForeSolution";
import { QUADRUPED_SCAPULA_RANGE } from "./QUADRUPED_SCAPULA_RANGE";
import { glenoidQuadrupedScapula } from "./glenoidQuadrupedScapula";
import { legQuadrupedScapula } from "./legQuadrupedScapula";
import { leastQuadrupedScapula } from "./leastQuadrupedScapula";
import { turnsQuadrupedForeFlexion } from "./turnsQuadrupedForeFlexion";

/**
 * Fit a fore limb allowing the scapula to protect humeral flexion.
 *
 * The candidate turns are the endpoints of the scapula's motion, the reach
 * circle about the moving shoulder, and a circle about the moving elbow at
 * each humeral limit on a sagittal foothold. Those circles intersect the
 * corresponding pivot-centred orbit by the law of cosines. A spatial
 * foothold uses the flexion crossings of the actual supported plane.
 * Test every crossing against the original limb solve on its anatomical
 * bend branch. Prefer an interior angle to a calculated boundary where the
 * pose reader must decompose the result again. A boundary-only fit can still
 * be returned and checked by the pose reader.
 *
 * @param input The geometry and limits at the selected body height.
 * @param solve Fit the existing limb at the candidate shoulder, returning its
 * five controls, or undefined when there is no reachable exact solution.
 * @returns The least turn with a solved limb, or undefined.
 */
export function solveQuadrupedForeAttachment(
  input: IQuadrupedForeAttachment,
  solve: (shoulder: IAutoMovieVector3) => readonly IAutoMovieVector3[] | undefined,
): IQuadrupedForeSolution | undefined {
  const { joint, target, height, reach, margin, upper, flexion } = input;
  const lateral: number = target.x - joint.glenoid.x;
  const degree: number = AutoMovieArchetypeUnits.DEGREE;
  const minimum: number = flexion.min * degree;
  const maximum: number = flexion.max * degree;
  const inset: number = Math.min(
    64 * Number.EPSILON * Math.PI,
    (maximum - minimum) / 4,
  );
  const nominal: number = leastQuadrupedScapula(joint, target, reach, height, margin);
  const original: IQuadrupedForeSolution | undefined = at(nominal, inset);
  if (original !== undefined) return original;
  const bound: number = QUADRUPED_SCAPULA_RANGE * degree / 2;
  const lower: number = input.lowerLength;
  const fromY: number = joint.glenoid.y - joint.pivot.y;
  const fromZ: number = joint.glenoid.z - joint.pivot.z;
  const toY: number = target.y - joint.pivot.y - height;
  const toZ: number = target.z - joint.pivot.z;
  const candidates: number[] = [0, -bound, bound];
  for (const distance of [reach.minimum, reach.minimum + margin, reach.maximum - margin, reach.maximum])
    if (Math.abs(lateral) <= distance)
      crossings(fromY, fromZ, legQuadrupedScapula(distance, lateral));
  const limits: readonly number[] = inset === 0
    ? [minimum, maximum]
    : [minimum, minimum + inset, maximum - inset, maximum];
  if (Math.abs(lateral) > margin / 4)
    candidates.push(...turnsQuadrupedForeFlexion(input, bound, limits));
  else
    for (const limit of limits) {
      const sine: number = Math.sin(limit);
      const cosine: number = Math.cos(limit);
      crossings(
        fromY + upper.y * cosine - upper.z * sine,
        fromZ + upper.y * sine + upper.z * cosine,
        lower,
      );
    }
  const sides: readonly number[][] = [-1, 1].map((direction: number): number[] =>
    candidates
      .filter((turn: number): boolean => turn * direction >= 0)
      .sort((a: number, b: number): number => direction * (a - b)),
  );
  return search(inset) ?? (inset > 0 ? at(nominal, 0) ?? search(0) : undefined);

  /** Read both turn directions within one permitted angular interval. */
  function search(padding: number): IQuadrupedForeSolution | undefined {
    const negative: IQuadrupedForeSolution | undefined = closest(sides[0]!, padding);
    const positive: IQuadrupedForeSolution | undefined = closest(sides[1]!, padding);
    if (negative === undefined) return positive;
    if (positive === undefined) return negative;
    return Math.abs(negative.turn) <= Math.abs(positive.turn) ? negative : positive;
  }

  /** Read one side of the turn range in order of increasing displacement. */
  function closest(
    ordered: readonly number[],
    padding: number,
  ): IQuadrupedForeSolution | undefined {
    for (let i: number = 0; i < ordered.length; ++i) {
      const edge: number = ordered[i]!;
      const actual: IQuadrupedForeSolution | undefined = at(edge, padding);
      if (actual !== undefined) return actual;
      const next: number | undefined = ordered[i + 1];
      if (next === undefined || next === edge) continue;
      const middle: number = (edge + next) / 2;
      if (middle === edge || middle === next) continue;
      let feasible: IQuadrupedForeSolution | undefined = at(middle, padding);
      if (feasible === undefined) continue;
      AutoMovieEngineMath.bracketedBisection(
        (turn: number): boolean => {
          const candidate: IQuadrupedForeSolution | undefined = at(turn, padding);
          if (candidate === undefined) return false;
          feasible = candidate;
          return true;
        },
        middle,
        edge,
        Number.MIN_VALUE,
      );
      return feasible;
    }
    return undefined;
  }

  /** Validate the actual branch's humerus relative to its rotated parent. */
  function at(turn: number, padding: number): IQuadrupedForeSolution | undefined {
    const shoulder: IAutoMovieVector3 = glenoidQuadrupedScapula(joint, turn);
    const points: readonly IAutoMovieVector3[] | undefined = solve({
      ...shoulder,
      y: shoulder.y + height,
    });
    if (points === undefined) return undefined;
    const y: number = points[1]!.y - points[0]!.y;
    const z: number = points[1]!.z - points[0]!.z;
    const absolute: number = Math.atan2(
      upper.y * z - upper.z * y,
      upper.y * y + upper.z * z,
    );
    const relative: number = absolute - turn;
    return relative >= minimum + padding && relative <= maximum - padding
      ? { turn, points }
      : undefined;
  }

  /** Append the two crossings of one pivot orbit and goal circle. */
  function crossings(y: number, z: number, radius: number): void {
    const a: number = Math.hypot(y, z);
    const b: number = Math.hypot(toY, toZ);
    const inner: number = Math.abs(a - b);
    const outer: number = a + b;
    if (a <= 0 || b <= 0 || radius < inner || radius > outer) return;
    const centre: number = Math.atan2(y * toZ - z * toY, y * toY + z * toZ);
    // Read the cosine law's half-angle without subtracting from an almost
    // unit cosine. Its numerator and denominator vanish on opposite tangencies.
    const half: number = 2 * Math.atan2(
      Math.sqrt((radius - inner) * (radius + inner)),
      Math.sqrt((outer - radius) * (outer + radius)),
    );
    for (const root of [centre - half, centre + half]) {
      const turn: number = Math.atan2(Math.sin(root), Math.cos(root));
      if (Math.abs(turn) > bound) continue;
      candidates.push(turn);
    }
  }
}
