import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieResult,
  IAutoMovieMotionHumanStep,
} from "@automovie/interface";

import { WALK_ROOT_REFERENCE_HIP } from "../locomotion/WALK_ROOT_REFERENCE_HIP";
import { CLIMB_STAIRS_STEP_CADENCE } from "./climb-stairs-step-timing/CLIMB_STAIRS_STEP_CADENCE";
import { admitStairCount } from "./admitStairCount";
import type { IStairTiming } from "./IStairTiming";

/*
 * The solver behind `AutoMovieMotionHumanStep.climbing` and `climb`: a flight
 * of stairs climbed step over step or step by step from standing before its
 * first nosing, ending with both feet on the last tread.
 *
 * Each foot lands with the middle of its sole on the middle of its tread at
 * its standing lateral place (`climbStairsPrints`); a swinging foot takes the
 * shortest path over the flight that keeps every sole point above the surface
 * under it and `stairs.clearance` above each edge it passes
 * (`climbStairsSwing`); the pelvis moves between the stances on minimum-jerk
 * progress over the middle of the feet, as high as both legs reach
 * (`climbStairsPelvis`, `lowerHumanPosture`); the heel rises about the ball as
 * the toes extend (`climbStairsToes`); the trunk inclines by `stairs.lean`
 * going up and a walk's inclination going down, shared by the lumbopelvic
 * rhythm. The cadence is 90 steps a minute (Mian, Narici, Minetti and
 * Baltzopoulos 2007, Gait Posture 26:463) scaled by the square root of the hip
 * height (Alexander 1984); each swing takes `stairs.swingShare` of a step.
 */

/**
 * The steps a flight takes and their period at the body's stair cadence.
 * Parameter body: The body.
 * Parameter props: The tread count and the pattern.
 * Returns: The step count and the step period, seconds.
 */
export function climbStairsStepTiming(
  body: Pick<IAutoMovieMotionHumanBody, "measure">,
  props: IAutoMovieMotionHumanStep.IClimbing,
): IAutoMovieResult<IStairTiming, IAutoMovieMotionError, null> {
  const admitted: ReturnType<typeof admitStairCount> = admitStairCount(props.count);
  if (!admitted.success) return admitted;
  const count: number = admitted.value;
  const steps: number = props.pattern === "stepByStep" ? 2 * count : count + 1;
  const period: number =
    (60 / CLIMB_STAIRS_STEP_CADENCE) *
    Math.sqrt(body.measure.hipHeight / WALK_ROOT_REFERENCE_HIP);
  return { success: true, value: { count, steps, period } };
}
