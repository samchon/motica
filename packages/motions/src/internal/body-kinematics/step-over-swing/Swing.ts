import type {
  AutoMovieHumanSide,
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IPlan as IStepOverPathPlan } from "../../foot-support/step-over-path/IPlan";

/**
 * The swing's correction of a posture at a second.
 * Parameter posture: The lowered posture, corrected in place.
 * Parameter t: Seconds.
 * Parameter footings: Each foot's placement and plant at the second.
 * Parameter toes: Each foot's toe extension, degrees.
 * Parameter hips: Both hip joints after the support lowering.
 * Parameter channels: The channels demanded of the plan.
 * Parameter lift: Each foot's continuous clearance after its preparation.
 * Parameter measure: Refit one probe starting at that prepared height.
 * Parameter leadToe: The toe extension that shares the prepared lead clock.
 * Parameter observed: Height added above the fit's current unraised ankle.
 * Parameter missed: Report an insufficient prepared lift at a probe.
 * Returns: The corrected posture.
 */
export type Swing = (
  channels?: readonly AutoMovieMotionHumanChannel[],
  lift?: Readonly<Record<AutoMovieHumanSide, (t: number) => number>>,
  measure?: AutoMovieHumanSide,
  leadToe?: (t: number) => number,
  observed?: (height: number) => void,
  missed?: (side: AutoMovieHumanSide, time: number, deficit: number) => void,
) => (
  posture: IAutoMovieMotionHumanPosture,
  t: number,
  footings: Record<
    AutoMovieHumanSide,
    ReturnType<IStepOverPathPlan["footAt"][AutoMovieHumanSide]>
  >,
  toes: Record<AutoMovieHumanSide, number>,
  hips: Record<AutoMovieHumanSide, IAutoMovieVector3>,
) => IAutoMovieMotionHumanPosture;
