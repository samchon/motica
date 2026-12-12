import type { IAutoMovieMotionError, IAutoMovieMotionHumanPosture, IAutoMovieResult } from "@automovie/interface";

import { humanPostureHeadingAngles } from "../../body-kinematics/humanPostureHeadingAngles";
import { turnHumanPosture } from "../../body-kinematics/turnHumanPosture";
import { refuse as prepareHumanFlightDiveLineupRefuse } from "./refuse";

/** Refuse limb and digit goals and resolve a shape key's turned root. */
export function direct(posture: IAutoMovieMotionHumanPosture): IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> {
  if (Object.values(posture.limbs).some((goal) => goal !== undefined) || Object.values(posture.digits ?? {}).some((goal) => goal !== undefined))
    return prepareHumanFlightDiveLineupRefuse("shape", "goal", "airborne shape keys need direct joint angles");
  if (posture.rotation === undefined) return { success: true, value: posture };
  const { position, rotation }: ReturnType<typeof turnHumanPosture> = turnHumanPosture(
    posture,
  );
  const { rotation: _, ...rest } = posture;
  return { success: true, value: { ...rest, root: position, ...humanPostureHeadingAngles(rotation) } };
}
