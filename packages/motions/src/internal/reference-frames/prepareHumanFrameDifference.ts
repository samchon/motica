import {
  AutoMovieEngineMotionFrame,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieRigidTransform } from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";
import type { HumanPostureAt } from "./HumanPostureAt";
import type { IPreparedHumanFrameReader } from "./IPreparedHumanFrameReader";

/** Measure a moving target at the center and both derivative samples. */
export function prepareHumanFrameDifference(
  offset: number,
  at: (film: number, t: number, input?: HumanPostureAt) => ReturnType<HumanFrameAtResult>,
): IPreparedHumanFrameReader["sample"] {
  const step: number = AutoMovieEngineMotionFrame.STEP;
  const difference: ReturnType<typeof AutoMovieEngineMotionFrame.prepareDifference> =
    AutoMovieEngineMotionFrame.prepareDifference(step);
  // A provider may reuse storage on its next read.
  function copy(frame: IAutoMovieRigidTransform): IAutoMovieRigidTransform {
    return {
      position: AutoMovieEngineVector3.copy(frame.position),
      rotation: AutoMovieEngineQuaternion.copy(frame.rotation),
    };
  }
  return (t: number, input?: HumanPostureAt): ReturnType<IPreparedHumanFrameReader["sample"]> => {
    const film: number = offset + t;
    const center: ReturnType<HumanFrameAtResult> = at(film, t, input);
    if (!center.success) return center;
    const here: IAutoMovieRigidTransform = copy(center.value);
    const earlier: ReturnType<HumanFrameAtResult> = at(film - step, t - step, input);
    const prior: IAutoMovieRigidTransform | undefined = earlier.success ? copy(earlier.value) : undefined;
    const later: ReturnType<HumanFrameAtResult> = at(film + step, t + step, input);
    if (prior === undefined || !later.success)
      return withContactWarnings({
        success: false,
        value: null,
        errors: [
          ...(earlier.success ? [] : earlier.errors),
          ...(later.success ? [] : later.errors),
        ],
      }, center, earlier, later);
    return withContactWarnings({ ...later, value: difference(prior, here, later.value) }, center, earlier);
  };
}
