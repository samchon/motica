import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type {
  IHumanSwingFlight as IPrepareHumanFlightSwingHumanSwingFlight,
} from "../../airborne-motion/prepare-human-flight-swing/IHumanSwingFlight";
import type { ISwingAngle } from "./ISwingAngle";

/** Fit equal Hermite spans of the pendulum angle for both the body and prop. */
export function prepareSwingAngle(
  swing: Pick<IPrepareHumanFlightSwingHumanSwingFlight, "trajectory" | "hips" | "anchor" | "direction" | "releasePosition" | "releaseVelocity"> & { timing: { release: number } },
  axis: IAutoMovieVector3,
  rotation: IAutoMovieQuaternion,
  start: number,
  release: number,
  stature: number,
): ISwingAngle {
  const rotated: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(axis);
  const local: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(rotation),
    axis,
  );
  const radius: number = AutoMovieEngineVector3.distance(
    swing.hips,
    swing.anchor,
  );
  const radiusSquared: number = radius ** 2;
  const initial: number = angleOf(
    AutoMovieEngineVector3.subtract(swing.hips, swing.anchor),
  );
  const omega: number = Math.PI / swing.trajectory.half;
  const span: number = release - start;
  // Hermite remainder bounds displacement at every point through the angle.
  const divisions: number = Math.max(1, Math.ceil(omega * span * (
    ((radius + stature) * Math.abs(initial)) /
    (384 * AutoMovieEngineFilmTolerance.REFINEMENT)
  ) ** 0.25));
  const times: number[] = [start];
  const angular: number[] = [];
  const coefficients: number[] = [];
  const origins: number[] = [];
  let a: number = 0;
  let rate: number = 0;
  for (let i: number = 1; i <= divisions; ++i) {
    const nextTime: number = i === divisions
      ? release
      : start + (i * span) / divisions;
    const next: number = i === divisions
      ? swing.timing.release
      : nextTime - start;
    const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      i === divisions ? swing.releasePosition : swing.trajectory.at(next),
      swing.anchor,
    );
    const velocity: IAutoMovieVector3 = i === divisions
      ? swing.releaseVelocity
      : swing.trajectory.velocity(next);
    const value: number = angleOf(offset) - initial;
    const speed: number = AutoMovieEngineVector3.dot(
      axis,
      AutoMovieEngineVector3.cross(offset, velocity),
    ) / radiusSquared;
    const width: number = nextTime - times[times.length - 1]!;
    const slope: number = (value - a) / width;
    const quadratic: number = (3 * slope - 2 * rate - speed) / width;
    const cubic: number = (rate + speed - 2 * slope) / width ** 2;
    const q: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      rotated(AutoMovieEngineMath.degrees(a)),
      rotation,
    );
    origins.push(q.x, q.y, q.z, q.w);
    for (const component of [local.x, local.y, local.z])
      coefficients.push(0, component * rate, component * quadratic, component * cubic);
    angular.push(a, rate, quadratic, cubic);
    times.push(nextTime);
    a = value;
    rate = speed;
  }
  return {
    angle: { times, width: 1, degree: 3, coefficients: angular },
    rotation: { times, width: 4, degree: 3, coefficients, origins },
  };

  function angleOf(offset: IAutoMovieVector3): number {
    return Math.atan2(
      AutoMovieEngineVector3.dot(offset, swing.direction),
      -offset.y,
    );
  }
}
