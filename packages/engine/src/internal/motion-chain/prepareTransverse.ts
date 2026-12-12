import type {
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { IAutoMovieEngineMotionChainWave } from "../../motion/IAutoMovieEngineMotionChainWave";
import { refuseKernel } from "../motion-validation/refuseKernel";
import type { ITransversePoint } from "./ITransversePoint";
import type { IWaveClock } from "./IWaveClock";
import type { IWaveResult } from "./IWaveResult";
import { transverseTurns } from "./transverseTurns";

/** Sfakiotakis, Lane and Davies (1999), DOI 10.1109/48.757275, §III-A and
 * Fig. 5(a), describe body waves by wavelength and amplitude envelope.
 * Sample Barrett et al.'s midline form as in Chowdhury et al. (2014),
 * DOI 10.1186/s40638-014-0015-2, and differentiate it for the rates.
 */
export function prepareTransverse(
  distances: readonly number[],
  clock: IWaveClock,
  side: IAutoMovieVector3,
  amplitude: (distance: number) => number,
): IWaveResult {
  const points: ITransversePoint[] = [];
  for (const distance of distances) {
    const metres: number = amplitude(distance);
    const rate: number = clock.omega * metres;
    if (
      // The lateral rate can overflow.
      metres < 0 ||
      Math.abs(rate) === Infinity ||
      (distance === 0 && metres !== 0)
    )
      return refuseKernel(
        "amplitude",
        "amplitude",
        metres,
        `Give a nonnegative amplitude with a representable rate at ${distance} metres${distance === 0 ? ", with amplitude zero at the head" : ""}.`,
      );
    points.push({
      amplitude: metres,
      rate,
      z: -distance,
      phase: clock.spatial(distance),
    });
  }
  const leading: readonly ITransversePoint[] = points.slice(0, -1);
  const lengths: number[] = leading.map(
    (point, i): number => point.z - points[i + 1]!.z,
  );
  const about: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: -side.y, y: side.x, z: 0 });
  function displacements(t: number): number[] {
    const phase: number = clock.temporal(t);
    return points.map(
      (point): number => point.amplitude * Math.sin(phase - point.phase),
    );
  }
  return {
    success: true,
    value: {
      speed: clock.speed,
      advance: 0,
      at: (t: number): IAutoMovieRigidTransform[] => {
        const values: number[] = displacements(t);
        return leading.map(
          (point, i): IAutoMovieRigidTransform => ({
            position: {
              x: side.x * values[i]!,
              y: side.y * values[i]!,
              z: point.z,
            },
            rotation: about(
              (Math.atan2(values[i]! - values[i + 1]!, lengths[i]!) * 180) /
                Math.PI,
            ),
          }),
        );
      },
      stretch: (t: number): number[] => {
        const values: number[] = displacements(t);
        return lengths.map((length, i): number =>
          Math.hypot(1, (values[i]! - values[i + 1]!) / length),
        );
      },
      rate: (t: number): IAutoMovieVector3[] => {
        const phase: number = clock.temporal(t);
        return leading.map(
          (point): IAutoMovieVector3 =>
            AutoMovieEngineVector3.scale(
              side,
              point.rate * Math.cos(phase - point.phase),
            ),
        );
      },
      turns: (): IAutoMovieEngineMotionChainWave.ITurn[] =>
        transverseTurns(points, lengths, clock),
    },
  };
}
