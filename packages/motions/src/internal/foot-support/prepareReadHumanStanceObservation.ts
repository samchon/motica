import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { preparePlantedHumanStance } from "./preparePlantedHumanStance";

/** Observe the supporting tracks before admitting the planted posture at a key. */
export function prepareReadHumanStanceObservation(
  context: IAutoMovieMotionHumanActionContext,
): (t: number) => IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> {
  const read: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(context);
  const plant: ReturnType<typeof preparePlantedHumanStance> = preparePlantedHumanStance(context);
  return (t: number): ReturnType<typeof read> => {
    const observed: ReturnType<typeof read> = read(t);
    if (!observed.success) return observed;
    return withContactWarnings(readHumanValidation(context, (): IAutoMovieMotionHumanPosture =>
      plant(observed.value, t), t), observed);
  };
}
