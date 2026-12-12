import type { IAutoMovieMotionTrajectory, IAutoMovieResult } from "@automovie/interface";

import { DEG2RAD } from "../../rotation/quaternion/DEG2RAD";
import { refuseTrajectory } from "../timing/refuseTrajectory";
import type { IMotionTrajectoryPath } from "./IMotionTrajectoryPath";
import type { IMotionTrajectoryPathBloss } from "./IMotionTrajectoryPathBloss";
import type { IMotionTrajectoryPathCursor } from "./IMotionTrajectoryPathCursor";
import type { IMotionTrajectoryPathJoin } from "./IMotionTrajectoryPathJoin";
import type { IMotionTrajectoryPathLay } from "./IMotionTrajectoryPathLay";
import type { IMotionTrajectoryPathLeg } from "./IMotionTrajectoryPathLeg";
import type { IMotionTrajectoryPathMeasure } from "./IMotionTrajectoryPathMeasure";
import type { IMotionTrajectoryPathRow } from "./IMotionTrajectoryPathRow";
import { prepareLayMotionTrajectoryRow } from "./prepareLayMotionTrajectoryRow";
import { prepareMotionTrajectoryCurvature } from "./prepareMotionTrajectoryCurvature";

/**
 * A trajectory's path: its legs measured, eased where it asks, and laid end
 * to end from its start, each clothoid row's pieces placed as it is laid.
 *
 * Each leg lays as one row, or, with a `transition`, as up to three: a
 * half-clothoid in from the join before, the leg's own shape shortened, and a
 * half-clothoid out to the join after. The two halves at a join run the
 * curvature linearly from the leg before's end to the leg after's start
 * through their mean, so curvature is continuous there and each leg keeps its
 * horizontal length. Between straights and turns this keeps the total heading
 * change too: the two halves turn `(κa + κb) L / 2`, what the legs turned over
 * the same `L`.
 *
 * A clothoid row is cut into pieces over which the heading varies by at most
 * half a radian, each piece's start placed once by quadrature from the one
 * before (integrateMotionTrajectoryCurve).
 *
 * A Bloss easement runs its curvature on `3t² − 2t³` of its share instead, so
 * its rate is continuous and 0 at both ends. A transition's two halves are the
 * two halves of one Bloss easement over the whole transition, each knowing its
 * offset in it, so the rate is continuous at the join too.
 *
 * Refuses an unrepresentable path length or a transition longer than a leg can give.
 */
export function prepareMotionTrajectoryPath(
  trajectory: IAutoMovieMotionTrajectory.ITrajectory,
): IAutoMovieResult<IMotionTrajectoryPath, IAutoMovieMotionTrajectory.IError, null> {
  const measures: IMotionTrajectoryPathMeasure[] = trajectory.legs.map(
    (leg: IAutoMovieMotionTrajectory.ILeg): IMotionTrajectoryPathMeasure => ({
        run:
          leg.kind === "turn"
            ? leg.radius * Math.abs(leg.angle) * DEG2RAD
            : leg.length,
        start: 0,
        end: 0,
      }),
  );
  // Curvature at each leg's ends: a clothoid starts where the leg before ends.
  let before: number = 0;
  trajectory.legs.forEach(
    (leg: IAutoMovieMotionTrajectory.ILeg, index: number): void => {
      const measure: IMotionTrajectoryPathMeasure = measures[index]!;
      if (leg.kind === "turn") {
        measure.start = Math.sign(leg.angle) / leg.radius;
        measure.end = measure.start;
      } else if (leg.kind === "clothoid") {
        measure.start = before;
        measure.end = leg.curvature;
      }
      before = measure.end;
    },
  );

  // The halves each join's easement takes from the legs on either side.
  const transition: number | undefined = trajectory.transition;
  const half: number = (transition ?? 0) / 2;
  const bloss: boolean = trajectory.easement === "bloss";
  const steps: boolean[] = measures.map(
    (measure: IMotionTrajectoryPathMeasure, index: number): boolean =>
      index > 0 && measures[index - 1]!.end !== measure.start,
  );
  if (transition !== undefined) {
    let longest: number = Infinity;
    measures.forEach((measure: IMotionTrajectoryPathMeasure, index: number): void => {
      const ends: number =
        (steps[index] ? 1 : 0) + (steps[index + 1] === true ? 1 : 0);
      if (ends > 0) longest = Math.min(longest, (2 * measure.run) / ends);
    });
    if (transition > longest)
      return refuseTrajectory(
        "trajectory.transition",
        transition,
        `a ${transition} m transition takes more than a leg's length from it`,
        "shorten the transition or lengthen the legs beside a curvature change",
        { kind: "range", minimum: 0, maximum: longest, unit: "m" },
      );
  }

  const rows: IMotionTrajectoryPathRow[] = [];
  const legs: IMotionTrajectoryPathLeg[] = [];
  const joins: IMotionTrajectoryPathJoin[] = [];
  let cursor: IMotionTrajectoryPathCursor = {
    x: trajectory.start.x,
    y: 0,
    z: trajectory.start.z,
    heading: trajectory.start.heading,
    length: 0,
    progress: 0,
  };
  for (const [index, leg] of trajectory.legs.entries()) {
    const measure: IMotionTrajectoryPathMeasure = measures[index]!;
    const legFrom: number = cursor.length;
    const eased: boolean = transition !== undefined;
    const inward: number = eased && steps[index] ? half : 0;
    const outward: number = eased && steps[index + 1] === true ? half : 0;
    if (!eased && steps[index])
      joins.push({
        index,
        distance: cursor.length,
        before: measures[index - 1]!.end,
        after: measure.start,
      });

    // The core keeps the leg's own shape; a clothoid core keeps its start
    // and rate.
    const coreRun: number = measure.run - inward - outward;
    const rate: number =
      leg.kind === "clothoid" ? (measure.end - measure.start) / measure.run : 0;
    const own: IMotionTrajectoryPathBloss | undefined =
      leg.kind === "clothoid" && leg.easement === "bloss"
        ? {
            full: measure.run,
            offset: 0,
            change: measure.end - measure.start,
          }
        : undefined;
    const coreEnd: number =
      leg.kind === "clothoid"
        ? own === undefined
          ? measure.start + rate * coreRun
          : prepareMotionTrajectoryCurvature({
              start: measure.start,
              rate,
              inserted: false,
              bloss: own,
            })(coreRun)
        : measure.end;
    const lay: IMotionTrajectoryPathLay = prepareLayMotionTrajectoryRow(
      index,
      leg,
      measure.run,
    );
    if (inward > 0) {
      const middle: number = (measures[index - 1]!.end + measure.start) / 2;
      const laid = lay(cursor, inward, {
        type: "clothoid",
        start: middle,
        rate: (measure.start - middle) / inward,
        inserted: true,
        ...(bloss
          ? {
              bloss: {
                full: 2 * half,
                offset: half,
                change: measure.start - measures[index - 1]!.end,
              },
            }
          : {}),
      });
      if (!laid.success) return laid;
      rows.push(laid.value.row);
      cursor = laid.value.cursor;
    }
    if (coreRun > 0 || (inward === 0 && outward === 0)) {
      const laid = lay(
        cursor,
        coreRun,
        leg.kind === "straight"
          ? { type: "straight" }
          : leg.kind === "turn"
            ? {
                type: "turn",
                side: Math.sign(leg.angle),
                radius: leg.radius,
              }
            : {
                type: "clothoid",
                start: measure.start,
                rate,
                inserted: false,
                ...(own === undefined ? {} : { bloss: own }),
              },
      );
      if (!laid.success) return laid;
      rows.push(laid.value.row);
      cursor = laid.value.cursor;
    }
    if (outward > 0) {
      const middle: number = (coreEnd + measures[index + 1]!.start) / 2;
      const laid = lay(cursor, outward, {
        type: "clothoid",
        start: coreEnd,
        rate: (middle - coreEnd) / outward,
        inserted: true,
        ...(bloss
          ? {
              bloss: {
                full: 2 * half,
                offset: 0,
                change: measures[index + 1]!.start - coreEnd,
              },
            }
          : {}),
      });
      if (!laid.success) return laid;
      rows.push(laid.value.row);
      cursor = laid.value.cursor;
    }
    legs.push({ leg, from: legFrom, span: cursor.length - legFrom });
  }
  return { success: true, value: { rows, legs, joins, length: cursor.length } };
}
