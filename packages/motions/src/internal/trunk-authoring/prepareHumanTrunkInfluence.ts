import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanTrunkLedInfluence } from "./prepareHumanTrunkLedInfluence";

/** Admit the authored window before extending its rise for postural lead. */
export function prepareHumanTrunkInfluence<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props:
    | IAutoMovieMotionHumanTrunk.IBow<Instant>
    | IAutoMovieMotionHumanTrunk.ICounterbalance<Instant>
    | IAutoMovieMotionHumanTrunk.ICrouch<Instant>
    | IAutoMovieMotionHumanTrunk.ILean<Instant>,
): IAutoMovieResult<ReturnType<typeof prepareHumanTrunkLedInfluence>, IAutoMovieMotionError, null> {
  const window: ReturnType<typeof props.phases.influence> = props.phases.influence(props);
  if (!window.success) return window;
  return withContactWarnings(
    readHumanValidation(context, (): ReturnType<typeof prepareHumanTrunkLedInfluence> =>
      prepareHumanTrunkLedInfluence(context, props, window.value),
    ),
    window,
  );
}
