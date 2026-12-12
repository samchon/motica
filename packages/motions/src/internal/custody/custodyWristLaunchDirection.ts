import {
  AutoMovieEngineAir,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieBallisticSolution,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanCustody,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * Read the local strike direction of a nominal ball release at fixed speed.
 */
export function custodyWristLaunchDirection(
  frame: IAutoMovieMotionHumanCustody.IWristReleaseFrame,
  target: IAutoMovieVector3,
  speed: number,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const { release, centre, forward }: IAutoMovieMotionHumanCustody.IWristReleaseFrame = frame;
  const ahead: number = AutoMovieEngineVector3.dot(
    AutoMovieEngineVector3.subtract(target, centre),
    forward,
  );
  const aim: IAutoMovieBallisticSolution | null = ahead > 0
    ? AutoMovieEngineAir.prepareSolveBallisticLaunch(centre, speed)(target)
    : null;
  if (aim === null)
    return refuseHumanMotion({
      kind: "reach",
      axis: "target",
      value: target,
      reason: ahead > 0
        ? "the ball cannot reach this point at the stated speed"
        : "the aim point must lie ahead of the release",
      fix: "aim at a closer point ahead of the thrower, or raise the release speed",
    });
  const value: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(release.rotation),
    AutoMovieEngineVector3.normalize(aim.velocity),
  );
  return { success: true, value };
}
