import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeEquineGoniometry } from "../../animals/AutoMovieArchetypeEquineGoniometry";
import { compareEquineJointLimitsArchetype } from "./compareEquineJointLimitsArchetype";
import { readEquineJointLimits } from "./readEquineJointLimits";

/** Project marker rays and compare their oriented included angle. */
export function measureEquineGoniometryArchetype(input: AutoMovieArchetypeEquineGoniometry.IInput): AutoMovieArchetypeEquineGoniometry.IResult {
  if (
    input.planeNormal.x === 0 &&
    input.planeNormal.y === 0 &&
    input.planeNormal.z === 0
  )
    throw new RangeError(
      "The equine measurement plane needs a nonzero normal",
    );

  const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    input.planeNormal,
  );
  const first: IAutoMovieVector3 = project(input.markers[0]);
  const second: IAutoMovieVector3 = project(input.markers[2]);
  const signedDegrees: number =
    Math.atan2(
      AutoMovieEngineVector3.dot(
        normal,
        AutoMovieEngineVector3.cross(first, second),
      ),
      AutoMovieEngineVector3.dot(first, second),
    ) *
    (180 / Math.PI);
  const oriented: number =
    signedDegrees < 0 ? 360 + signedDegrees : signedDegrees;

  // Rounding a negative infinitesimal turn to 360 represents the same zero ray.
  const includedAngle: number =
    oriented === 360 || oriented === 0 ? 0 : oriented;
  return {
    includedAngle,
    normal,
    projectedRays: [first, second],
    comparison: compareEquineJointLimitsArchetype(
      input.bone,
      input.studyDoi,
      includedAngle,
    ),
    limits: readEquineJointLimits(input.bone).limits,
  };

  /**
   * A unit double-cross projection retains orientation without subtractive
   * axial cancellation.
   */
  function project(marker: Readonly<IAutoMovieVector3>): IAutoMovieVector3 {
    const displacement: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      marker,
      input.markers[1],
    );
    // Detects overflow of the marker difference, which leaves no ray.
    if (
      Math.abs(displacement.x) === Infinity ||
      Math.abs(displacement.y) === Infinity ||
      Math.abs(displacement.z) === Infinity
    )
      throw new RangeError(
        "An equine marker difference exceeds binary64 range",
      );
    const direction: IAutoMovieVector3 =
      AutoMovieEngineVector3.normalize(displacement);
    const projected: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
      normal,
      AutoMovieEngineVector3.cross(direction, normal),
    );

    // An overflowing marker displacement cannot produce a nonzero ray.
    if (AutoMovieEngineVector3.length(projected) <= 0)
      throw new RangeError(
        "An equine marker ray has no nonzero planar projection",
      );
    return AutoMovieEngineVector3.normalize(projected);
  }
}
