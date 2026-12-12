import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFitGoals,
  IAutoMovieMotionHumanPose,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { prepareHumanFitGoalsLandmark } from "../goals/prepareHumanFitGoalsLandmark";

/** Admit the authored landmarks at the same pose from which the fit starts. */
export function admitFitGeometry(
  context: IAutoMovieMotionHumanActionContext,
  seed: IAutoMoviePose,
  goals: readonly IAutoMovieMotionHumanPose.IFitAngle[],
): IAutoMovieResult<null, IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  const demand: Set<AutoMovieHumanoidBone> = new Set();
  for (const goal of goals)
    for (const landmark of goal.at)
      for (const point of landmark) demand.add(point.bone);
  const bones: IAutoMovieResolvedBones = preparePoseBones(context.body, [...demand])(seed);
  for (const [index, goal] of goals.entries()) {
    const before: number = errors.length;
    for (const [which, landmark] of goal.at.entries()) {
      for (const point of landmark) {
        if (bones[AutoMovieEngineBoneIndex[point.bone]] !== undefined) continue;
        errors.push(toHumanMotionError({
          kind: "affordance",
          axis: `angles[${index}].at[${which}]`,
          value: point.bone,
          reason: `the fit landmark's bone ${point.bone} is absent from the performer`,
          fix: "choose an angle measured on bones the performer has",
        }, context.offset));
      }
    }
    if (errors.length !== before) continue;
    const [a, centre, b]: readonly [
      IAutoMovieMotionHumanFitGoals.Landmark,
      IAutoMovieMotionHumanFitGoals.Landmark,
      IAutoMovieMotionHumanFitGoals.Landmark,
    ] = goal.at;
    const vertex: IAutoMovieVector3 = prepareHumanFitGoalsLandmark(centre)(bones);
    const first: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(prepareHumanFitGoalsLandmark(a)(bones), vertex);
    const last: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(prepareHumanFitGoalsLandmark(b)(bones), vertex);
    if (AutoMovieEngineVector3.length(AutoMovieEngineVector3.cross(first, last)) > 0) continue;
    errors.push(toHumanMotionError({
      kind: "parameter",
      axis: `angles[${index}].at`,
      value: goal.at,
      reason: "the included angle has coincident or collinear rays in the starting pose",
      fix: "separate its landmarks or give the fit a noncollinear starting pose",
    }, context.offset, vertex));
  }
  return errors.length === 0
    ? { success: true, value: null }
    : { success: false, value: null, errors };
}
