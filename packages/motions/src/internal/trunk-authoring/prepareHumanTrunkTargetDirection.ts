import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTrunkTarget,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";

/**
 * The way from the hips to a target's origin at a second, or away from it. The
 * hips' world point on a posture is the root plus the rest hips turned by the
 * posture's heading.
 */
export function prepareHumanTrunkTargetDirection(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionHumanTrunkTarget,
): (posture: IAutoMovieMotionHumanPosture, t: number) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const frame: ReturnType<ReturnType<typeof prepareHumanFrame>>["at"] = prepareHumanFrame(
    context,
    target.target,
  )().at;
  const rest: IAutoMovieVector3 =
    context.body.rest[AutoMovieEngineBoneIndex.hips]!;
  const sign: number = target.away === true ? -1 : 1;
  return (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> => {
    const observed: ReturnType<typeof frame> = frame(t);
    if (!observed.success) return observed;
    const value: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.subtract(
        observed.value.position,
        AutoMovieEngineVector3.add(
          posture.root,
          AutoMovieEngineQuaternion.rotateVector(
            humanPostureHeading(posture),
            rest,
          ),
        ),
      ),
      sign,
    );
    return { ...observed, value };
  };
}
