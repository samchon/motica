import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type {
  IPrepareHumanSampledTrajectoryProps,
} from "./IPrepareHumanSampledTrajectoryProps";
import {
  humanSampledTrajectoryClock as clock,
} from "./humanSampledTrajectoryClock";
import {
  prepareHumanSampledTrajectoryLay as lay,
  prepareHumanSampledTrajectoryLayResult as layResult,
} from "./prepareHumanSampledTrajectoryLay";

/**
 * Prepare a value solved in preparation as a knot trajectory over an interval, its
 * knots placed by AutoKnots (Vitenti et al. 2024, arXiv:2412.13423;
 * `prepareHumanAdaptiveKnots`) to the call site's own requirement, so no knot
 * is placed by a fixed rule. Two kinds of second are forced knots: a mark,
 * where a contact changes but the value runs on (a toe-off under a lowering
 * pelvis), which the trajectory passes without stopping; and a break, where the
 * value's own rule changes (a foot's pivot at its toe-off), at which the trajectory
 * is split, so no trajectory reaches across it. AutoKnots fills each stretch
 * between two forced knots, and each piece between two breaks is the shared
 * minimum-jerk path through all its knots (`prepareHumanKnotTrajectory`, Flash and
 * Hogan 1985, J. Neurosci. 5(7):1688), at rest at its two ends. A read takes
 * the piece its second lies in and holds the interval's end values outside it.
 * Forced knots nearer than `GAP` to each other or to an end are one, and an
 * interval no longer than `GAP` holds the value at its start.
 * Parameter props: The interval, its forced knots, the value, the tolerance and the
 * knot limit.
 * Returns: The value at a second.
 */
export function prepareHumanSampledTrajectory(
  props: IPrepareHumanSampledTrajectoryProps,
): (t: number) => number[] {
  return lay(props, clock(props));
}

/** Prepare a trajectory whose exact samples can decline with a finding. */
export function prepareHumanSampledTrajectoryResult(
  props: Omit<IPrepareHumanSampledTrajectoryProps, "sample"> & {
    sample(t: number): IAutoMovieResult<readonly number[], IAutoMovieMotionError, null>;
  },
): IAutoMovieResult<(t: number) => number[], IAutoMovieMotionError, null> {
  return layResult(props, clock(props));
}
