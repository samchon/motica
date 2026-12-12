import {
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

/** Interpolate shoulder-to-wrist radius and sweep its direction on the sphere. */
export function prepareShoulderRadialPath(
  from: IAutoMovieVector3,
  to: IAutoMovieVector3,
  ahead: IAutoMovieVector3,
): (ratio: number) => IAutoMovieVector3 {
  const a = AutoMovieEngineVector3.length(from);
  const b = AutoMovieEngineVector3.length(to);
  if (a === 0 || b === 0) return AutoMovieEngineVector3.prepareLerp(from, to);
  const first = AutoMovieEngineVector3.scale(from, 1 / a);
  const last = AutoMovieEngineVector3.scale(to, 1 / b);
  const cross = AutoMovieEngineVector3.cross(first, last);
  const aheadAxis = AutoMovieEngineVector3.cross(first, ahead);
  // At the antipode the endpoint selects a half-turn but no plane. Continue
  // through the body-relative front when it supplies a pole.
  const halfTurn = AutoMovieEngineVector3.length(cross) <= Number.EPSILON &&
    AutoMovieEngineVector3.dot(first, last) < 0 &&
    AutoMovieEngineVector3.length(aheadAxis) > Number.EPSILON;
  const change = halfTurn
    ? AutoMovieEngineQuaternion.prepareAxisAngle(AutoMovieEngineVector3.normalize(aheadAxis))(180)
    : AutoMovieEngineMath.rotationBetween(first, last);
  const turn = AutoMovieEngineQuaternion.prepareSlerp(AutoMovieEngineQuaternion.identity(), change);
  return (ratio: number): IAutoMovieVector3 =>
    AutoMovieEngineVector3.scale(AutoMovieEngineQuaternion.rotateVector(turn(ratio), first), a + (b - a) * ratio);
}
