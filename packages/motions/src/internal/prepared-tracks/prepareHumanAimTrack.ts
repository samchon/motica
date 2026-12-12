import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieMotionHumanPreparedAim,
} from "@automovie/interface";

import type { IHumanAimTrackKeys } from "./IHumanAimTrackKeys";
import { prepareHumanTrackBase } from "./prepareHumanTrackBase";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Aim a bone chain at a live input on every sample.
 *
 * Require one weight in [0, 1] per bone and a final weight of 1 so the
 * aimed bone reaches the target.
 */
export function prepareHumanAimTrack(
  keys: IHumanAimTrackKeys,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedAim, IAutoMovieMotionError, null> {
  if (
    keys.weights.length !== keys.bones.length ||
    keys.weights.at(-1) !== 1 ||
    keys.weights.some((weight: number): boolean => weight < 0 || weight > 1)
  )
    return refuseHumanMotion({
      ...(context === undefined ? {} : { performer: context.subject }),
      kind: "parameter",
      axis: "weights",
      value: keys.weights,
      feasible: { kind: "range", minimum: 0, maximum: 1, unit: "" },
      reason: `an aim's weights must number its ${keys.bones.length} bones, each in [0, 1] and the last 1`,
      fix: "give the aimed bone 1",
    }, context === undefined ? undefined : context.offset + keys.start);
  return { success: true, value: {
    type: "aim",
    ...prepareHumanTrackBase(keys),
    input: keys.input,
    chain: keys.bones.map(
      (
        bone: AutoMovieHumanoidBone,
        i: number,
      ): IAutoMovieMotionHumanPreparedAim.ILink => ({
        bone,
        weight: keys.weights[i]!,
      }),
    ),
    axis: keys.axis,
    ...(keys.point === undefined ? {} : { point: keys.point }),
  } };
}
