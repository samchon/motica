import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanVariationProfiled,
  IAutoMovieMotionHumanWalkGait,
  IAutoMovieResult,
} from "@automovie/interface";

import { WALK_FROUDE } from "../../gait-admission/WALK_FROUDE";
import { runGait } from "../../gait-admission/runGait";
import { HUMAN_GAIT_SNEAK } from "../../locomotion/HUMAN_GAIT_SNEAK";
import { WALK_FACING_BACKWARD } from "../../locomotion/WALK_FACING_BACKWARD";
import { prepareHumanGaitSneaking } from "../../locomotion/prepareHumanGaitSneaking";
import { walkWalking } from "../../locomotion/walkWalking";
import { createHumanRangeRefusal } from "../../human-refusal-diagnostics/createHumanRangeRefusal";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionAbortProps } from "../../human-refusal-diagnostics/IHumanMotionAbortProps";

/** Select the existing walking or running gait at the body's requested pace. */
export function travelGait(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IMeasureLocomote,
  profile: IAutoMovieMotionHumanVariationProfiled | undefined,
): IAutoMovieResult<IAutoMovieMotionHumanWalkGait, IAutoMovieMotionError, null> {
  const pace: IAutoMovieMotionHumanStep.IMeasureLocomote["speed"] = props.speed;
  const gL: number =
    AutoMovieEngineGravity.STANDARD * context.body.measure.hipHeight;
  const running: IAutoMovieMotionHumanWalkGait = runGait(
    pace === "slow" ? "jog" : pace === "fast" ? "sprint" : "run",
  );
  const reverse: boolean = props.mode === "backpedal";
  const share: number = reverse ? WALK_FACING_BACKWARD : 1;
  // The forward walk-to-run transition is Fr = 0.5 (Alexander 1984).
  // walkFacing applies the same directional share to speed and step length.
  const walkLimit: number = Math.sqrt(gL * 0.5) * share;
  const run: boolean =
    props.mode === "run" ||
    (reverse && typeof pace === "number" && pace > walkLimit);
  const walking: IAutoMovieMotionHumanWalkGait =
    profile?.gait ?? (props.mode === "crouch"
      ? prepareHumanGaitSneaking({ bob: { mean: -HUMAN_GAIT_SNEAK.drop, amplitude: 0 } })
      : walkWalking(WALK_FROUDE[typeof pace === "number" ? "normal" : (pace ?? "normal")]));
  if (typeof pace !== "number") {
    if (run) return { success: true, value: running };
    return {
      success: true,
      value: profile !== undefined && pace !== undefined
        ? {
          ...walking,
          froude: walking.froude * WALK_FROUDE[pace] / WALK_FROUDE.normal,
          }
        : walking,
    };
  }
  const maximum: number = run
    ? Math.sqrt(gL * runGait("sprint").froude) * share
    : walkLimit;
  if (!(pace > 0 && pace <= maximum))
    return createHumanRangeRefusal("speed", pace, {
      minimum: 0, maximum, unit: "m/s", open: "minimum", kind: "range",
    }, (finding: IHumanMotionAbortProps): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> =>
      humanValidationFailure(context, [finding]));
  const froude: number = (pace / share) ** 2 / gL;
  return { success: true, value: { ...(run ? running : walking), froude } };
}
