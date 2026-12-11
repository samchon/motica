import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepare as prepareHumanFallPrepare } from "../human-reaction/fall/prepare-human-fall/prepare";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { prepareHumanBeneath } from "../reference-frames/prepareHumanBeneath";
import type { IPreparedFallAt } from "./IPreparedFallAt";

/** Bind the exit posture and the drag response at the same second. */
export function prepareFallAt(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IMeasureFall,
  start: number,
): IAutoMovieResult<IPreparedFallAt, IAutoMovieMotionError, IPreparedFallAt | null> {
  const entered: IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): IAutoMovieMotionHumanPosture =>
      prepareHumanBeneath(context)(start), start,
    );
  if (!entered.success) return entered;
  const entry: IAutoMovieMotionHumanPosture = entered.value;
  const fall: ReturnType<typeof prepareHumanFallPrepare> =
    prepareHumanFallPrepare(context, props, entry.root, start);
  return fall.value === null ? noHumanMotionValue(fall) : {
    ...fall,
    value: { entry, path: fall.value },
  };
}
