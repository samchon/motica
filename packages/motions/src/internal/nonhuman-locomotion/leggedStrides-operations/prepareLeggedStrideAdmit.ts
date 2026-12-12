import type {
  IAutoMovieErrorRange,
  IAutoMovieMotionTrajectory,
} from "@automovie/interface";
import type { ILeggedRefusal } from "../ILeggedRefusal";

import type { ILeggedTableReading } from "../leggedTable-operations/ILeggedTableReading";
import { readLeggedTableRange } from "../leggedTable-operations/readLeggedTableRange";

/**
 * A gait the stride can take at its speed: a speed above the gait's rows is
 * refused, and one below them only while the trajectory speeds up from or slows
 * to a stop, or in the slowest ordered gait or the backward gait, whose
 * stride keeps its length at a slow walk or a slow rein-back.
 */
export function prepareLeggedStrideAdmit<Gait extends string, Effector extends string>(
  reading: ILeggedTableReading<Gait, Effector>,
  gait: Gait,
): (
  state: IAutoMovieMotionTrajectory.IState,
  cue: number,
) => ILeggedRefusal | null {
  const range: IAutoMovieErrorRange = readLeggedTableRange(
    reading,
    gait,
  );
  // The slowest ordered gait and the backward gait keep their stride length
  // at a slow speed.
  const slow: boolean =
    gait === reading.table.order[0] || gait === reading.table.backward;
  return (
    state: IAutoMovieMotionTrajectory.IState,
    cue: number,
  ): ILeggedRefusal | null => {
    const above: boolean = state.speed > range.maximum! * (1 + 1e-9);
    const below: boolean =
      state.speed < range.minimum! && state.acceleration === 0 && !slow;
    if (!above && !below) return null;
    return {
      success: false,
      axis: cue >= 0 ? `cues[${cue}].gait` : "trajectory.speed",
      value: cue >= 0 ? gait : state.speed,
      feasible: range,
      reason: `the ${gait} covers ${range.minimum} to ${range.maximum} m/s at this body, and the trajectory moves at ${state.speed} m/s`,
      fix:
        cue >= 0
          ? "command a gait whose range holds the trajectory's speed there, or change the trajectory's speed"
          : "slow the trajectory to the table's fastest gait",
    };
  };
}
