import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitStandingEntry } from "../entry-support/admitStandingEntry";
import { prepareStandPart } from "../foot-support/prepareStandPart";

/**
 * Stand quietly for the whole act: feet planted, the body settling upright
 * over them, the arms hanging relaxed, swaying slightly.
 */
export function baseStand(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IStand<string>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const admitted: ReturnType<typeof admitStandingEntry> = admitStandingEntry(context);
  if (!admitted.success) return admitted;
  return prepareStandPart(context, {
    end: props.phases.end,
    ...(props.side === undefined ? {} : { side: props.side }),
    ...(props.sway === undefined ? {} : { sway: props.sway }),
    ...(props.on === undefined ? {} : { on: props.on }),
  });
}
