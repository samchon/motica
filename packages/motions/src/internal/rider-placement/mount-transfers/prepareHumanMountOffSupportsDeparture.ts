import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineStationHermite,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieRigidTransform } from "@automovie/interface";

import type { HumanMountOffSupportsOffset } from "./HumanMountOffSupportsOffset";
import type { IHumanMountOffSupportsRate } from "./IHumanMountOffSupportsRate";

/**
 * Add the outgoing material's measured motion to a stationary-ended flight
 * curve. The quintic's first derivative is one at release and its value
 * and derivatives are zero at the destination, so the floor is unaltered.
 */
export function prepareHumanMountOffSupportsDeparture(
  rate: IHumanMountOffSupportsRate,
  span: number,
): HumanMountOffSupportsOffset | undefined {
  const speed: number =
    AutoMovieEngineVector3.length(rate.spin) /
    AutoMovieEngineQuaternion.DEG2RAD;
  if (
    span <= 0 ||
    (AutoMovieEngineVector3.dot(rate.velocity, rate.velocity) === 0 &&
      speed === 0)
  )
    return undefined;
  const turn: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> =
    AutoMovieEngineQuaternion.prepareAxisAngle(rate.spin);
  const weights = AutoMovieEngineStationHermite.prepareWeights(span, 0, true);
  return (t: number): IAutoMovieRigidTransform => {
    const u: number = Math.min(1, Math.max(0, t / span));
    const weight: number = weights(u)[1]!;
    return {
      position: AutoMovieEngineVector3.scale(rate.velocity, weight),
      rotation: turn(speed * weight),
    };
  };
}
