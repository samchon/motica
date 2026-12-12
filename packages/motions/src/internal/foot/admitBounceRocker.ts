import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareLayPreparedLimb } from "../prepared-track-sampling/prepareLayPreparedLimb";
import { preparePlacePreparedBone } from "../prepared-track-sampling/preparePlacePreparedBone";
import { humanBeneathPosed } from "../reference-frames/humanBeneathPosed";
import type { IBounceKey } from "./IBounceKey";

/** Confirm the fitted forefoot and heel at each distinct rise key. */
export function admitBounceRocker(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  track: IAutoMovieMotionHumanPreparedLimb,
  rise: readonly IBounceKey[],
  frame: IAutoMovieRigidTransform | undefined,
  ball: IAutoMovieVector3,
  heel: IAutoMovieVector3,
  refuse: () => IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const lay: ReturnType<typeof prepareLayPreparedLimb> = prepareLayPreparedLimb(
    context.body,
    frame === undefined ? track : { ...track, source: 0 },
  );
  const foot: ReturnType<typeof preparePlacePreparedBone> =
    preparePlacePreparedBone(context.body, `${side}Foot`);
  const neutral: IAutoMovieMotionHumanPosture =
    humanBeneathPosed(context.entry.pose, context.entry.posture);
  const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const inputs: readonly IAutoMovieMotionFrameSample[] = frame === undefined
    ? []
    : [
        {
          transform: frame,
          velocity: zero,
          angularVelocity: zero,
          acceleration: zero,
        },
      ];
  const world: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> | undefined =
    frame === undefined
      ? undefined
      : AutoMovieEngineRigidTransform.prepareCompose(frame);
  for (const { goal: key } of rise) {
    const local: IAutoMovieRigidTransform = {
      position: key.goal.point,
      rotation: key.goal.rotation,
    };
    const target: IAutoMovieRigidTransform = world?.(local) ?? local;
    const asked: ReturnType<typeof AutoMovieEngineRigidTransform.preparePoint> =
      AutoMovieEngineRigidTransform.preparePoint(target);
    const shown: ReturnType<typeof AutoMovieEngineRigidTransform.preparePoint> =
      AutoMovieEngineRigidTransform.preparePoint(
        foot(lay(key.time, inputs, neutral)),
      );
    if (
      AutoMovieEngineVector3.distance(shown(ball), asked(ball)) > AutoMovieEngineFilmTolerance.RIGID ||
      AutoMovieEngineVector3.distance(shown(heel), asked(heel)) > AutoMovieEngineFilmTolerance.RIGID
    )
      return refuse();
  }
  return { success: true, value: undefined };
}
