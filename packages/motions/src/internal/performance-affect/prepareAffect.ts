import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanAffect,
  IAutoMovieMotionHumanLayer,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { prepareHumanPart } from "../../internal/action-preparation/prepareHumanPart";
import { display } from "./prepare-affect/display";

/**
 * Affect displays as an additive layer, each a few pulses of trunk, shoulder,
 * head and jaw angles that start and end at zero. A pulse is keyed where it
 * turns, at rest there, so every segment is a minimum-jerk quintic, and the
 * pulses of a display add.
 *
 * They are joint angles because no body point is brought anywhere: the display
 * is the trunk's and head's own convulsion or stretch. Limb goals are untouched
 * and solved after the trunk, so contacts and held objects stay where they are.
 *
 * Amplitudes and timings are provisional, read from no measured source, except
 * where a display cites one.
 */
export function prepareAffect(
  displays: readonly IAutoMovieMotionHumanAffect.IDisplay[],
): IAutoMovieResult<IAutoMovieMotionHumanLayer, IAutoMovieMotionError, IAutoMovieMotionHumanLayer | null> {
  const tracks: IAutoMovieMotionHumanPreparedJoint[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const shown of displays) {
    const result: ReturnType<typeof display> = display(shown);
    if (result.success) tracks.push(...result.value);
    else errors.push(...result.errors);
  }
  if (errors.length !== 0 && tracks.length === 0) return { success: false, value: null, errors };
  const value: IAutoMovieMotionHumanLayer = {
    name: "affect",
    channels: ["head", "trunk"],
    prepare: (): IAutoMovieMotionHumanPreparedPart =>
      prepareHumanPart({ tracks }),
  };
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}
