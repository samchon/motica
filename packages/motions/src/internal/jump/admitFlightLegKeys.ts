import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareAdmitHumanLimbReach } from "../limb-chain-placement/prepareAdmitHumanLimbReach";

/** Admit the fixed support geometry at the root path's phase boundaries. */
export function admitFlightLegKeys(
  context: IAutoMovieMotionHumanActionContext,
  read: (t: number) => IAutoMovieMotionHumanPosture,
  times: readonly number[],
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const { body }: IAutoMovieMotionHumanActionContext = context;
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> = prepareAssembleHumanPosture(
    body,
  );
  const admitLeft: ReturnType<typeof prepareAdmitHumanLimbReach> = prepareAdmitHumanLimbReach(
    body,
    "leftLeg",
  );
  const admitRight: ReturnType<typeof prepareAdmitHumanLimbReach> = prepareAdmitHumanLimbReach(
    body,
    "rightLeg",
  );
  for (const time of times) {
    const key: IAutoMovieMotionHumanPosture = read(time);
    const pose: IAutoMoviePose = assemble({ ...key, limbs: {} }).pose;
    const left = admitLeft(pose, { ...key.limbs.leftLeg!, reach: "exact" });
    if (!left.success) return locate(left, time);
    const right = admitRight(pose, { ...key.limbs.rightLeg!, reach: "exact" });
    if (!right.success) return locate(right, time);
  }
  return { success: true, value: undefined };

  function locate(
    declined: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
    time: number,
  ): typeof declined {
    return {
      ...declined,
      errors: declined.errors.map((finding) => ({
        ...finding,
        location: { filmTime: context.offset + time, ...finding.location },
      })),
    };
  }
}
