import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieSkeletonPoseResolution,
} from "@automovie/interface";

import {
  prepareAssembleHumanPosture,
} from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";

/**
 * The body beneath placed at a second.
 */
export function preparePlaceHumanBeneath(
  context: IAutoMovieMotionHumanActionContext,
): (t: number) => IAutoMovieResult<IAutoMovieSkeletonPoseResolution.IReading, IAutoMovieMotionError, null> {
  const { body }: IAutoMovieMotionHumanActionContext = context;
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  return (t: number): IAutoMovieResult<IAutoMovieSkeletonPoseResolution.IReading, IAutoMovieMotionError, null> => {
    const observed: ReturnType<typeof beneath> = beneath(t);
    if (!observed.success) return observed;
    return { ...observed, value: body.poseResolution.read(assemble(observed.value).pose) };
  };
}
