import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanVariation,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanVariation } from "../../../authoring/AutoMovieMotionHumanVariation";
import { HUMAN_REACH_VARIATION_LEAST } from "./HUMAN_REACH_VARIATION_LEAST";
import type { IHumanReachVariationAimed } from "./IHumanReachVariationAimed";
import { humanReachVariationKey } from "./humanReachVariationKey";
import { prepareHumanReachVariationWidth } from "./prepareHumanReachVariationWidth";

/**
 * Prepare the aimed movement's progress over the phase.
 *
 * Goal width comes from the positional tolerance or the point default. A
 * negligible or non-forward interval takes the minimum-jerk profile.
 */
export function prepareHumanReachVariationAimed(
  context: IAutoMovieMotionHumanActionContext,
  props: {
    goal: IAutoMovieMotionHumanEffectorGoal;
    rotation: IAutoMovieQuaternion;
    from: IAutoMovieVector3;
    to: IAutoMovieVector3;
    start: number;
    end: number;
  },
): IAutoMovieResult<IHumanReachVariationAimed, IAutoMovieMotionError, null> {
  const move: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    props.to,
    props.from,
  );
  const distance: number = AutoMovieEngineVector3.length(move);
  const duration: number = props.end - props.start;
  if (distance < HUMAN_REACH_VARIATION_LEAST || duration <= 0)
    return {
      success: true,
      value: {
        progress: AutoMovieEngineMotionSampling.prepareMinimumJerk().share,
        uses: [],
        variations: [],
      },
    };
  const width: number | undefined = prepareHumanReachVariationWidth(props.goal)(
    props.rotation,
    AutoMovieEngineVector3.scale(move, 1 / distance),
  );
  const tolerance: IAutoMovieMotionHumanDefault.IValued | undefined =
    width === undefined
      ? AutoMovieMotionHumanDefaults.value(context, { key: "contact.point" })
      : undefined;
  const prepared: ReturnType<typeof AutoMovieMotionHumanVariation.submovements> =
    AutoMovieMotionHumanVariation.submovements(context, {
      key: humanReachVariationKey(props.goal),
      distance,
      // The default point tolerance's radius where the goal has no width.
      target:
        width ??
        2 * (typeof tolerance?.value === "number" ? tolerance.value : 0),
      duration,
    });
  if (!prepared.success) return prepared;
  const movement: IAutoMovieMotionHumanVariation.IMovement = prepared.value;
  return { success: true, value: {
    progress: (ratio: number): number => movement.ratio(ratio),
    uses: tolerance === undefined ? [] : [tolerance.use],
    variations: movement.uses,
  } };
}
