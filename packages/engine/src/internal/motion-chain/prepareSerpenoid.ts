import type {
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import type { IAutoMovieEngineMotionChainWave } from "../../motion/IAutoMovieEngineMotionChainWave";
import { refuseKernel } from "../motion-validation/refuseKernel";
import type { ISerpenoidLink } from "./ISerpenoidLink";
import type { IWaveClock } from "./IWaveClock";
import type { IWaveResult } from "./IWaveResult";
import { serpenoidTurns } from "./serpenoidTurns";

/** Hirose and Yamada (2009), DOI 10.1109/MRA.2009.932130, eq. 8, give
 * sinusoidal curvature. Sample the equivalent phase-shifted tangent field
 * at link midpoints using Rezapour et al. (2014), DOI 10.1186/s40638-014-0003-6,
 * eqs. 43–44. Use eqs. 2–5 from Rezapour for the rigid-link sums.
 */
export function prepareSerpenoid(
  distances: readonly number[],
  clock: IWaveClock,
  side: IAutoMovieVector3,
  winding: number,
  bias: number,
): IWaveResult {
  if (winding < 0 || winding > 180)
    return refuseKernel(
      "amplitude",
      "winding",
      winding,
      "Give a winding angle in [0, 180] degrees.",
      { minimum: 0, maximum: 180, unit: "deg" },
    );
  const amplitude: number = (winding * Math.PI) / 180;
  const angularRate: number = -amplitude * clock.omega;
  // The angular rate can overflow.
  if (Math.abs(angularRate) === Infinity)
    return refuseKernel(
      "amplitude",
      "winding",
      winding,
      "Lower the winding or frequency to give a representable angular rate.",
    );
  const links: ISerpenoidLink[] = [];
  for (let i: number = 1; i < distances.length; ++i) {
    const start: number = distances[i - 1]!;
    const length: number = distances[i]! - start;
    const midpoint: number = start + length / 2;
    const heading: number = midpoint * bias;
    const phase: number = clock.spatial(midpoint);
    // The heading can overflow along a long chain.
    if (Math.abs(heading) === Infinity)
      return refuseKernel(
        "amplitude",
        "bias",
        bias,
        "Give a finite heading bias along the whole chain.",
      );
    const previous: ISerpenoidLink | undefined = links[i - 2];
    if (previous !== undefined) {
      const swing: number =
        2 * Math.abs(Math.sin((phase - previous.phase) / 2));
      if (
        Math.abs(bias) * (length / 2 + previous.length / 2) +
          swing * amplitude >=
        Math.PI
      )
        return refuseKernel(
          "amplitude",
          "winding",
          winding,
          "Lower winding or bias until adjacent links cannot fold back onto each other.",
        );
    }
    links.push({ length, phase, heading });
  }
  const about: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: -side.y, y: side.x, z: 0 });
  return {
    success: true,
    value: {
      speed: clock.speed,
      advance: 0,
      at: (t: number): IAutoMovieRigidTransform[] => {
        const phase: number = clock.temporal(t);
        let lateral: number = 0;
        let z: number = 0;
        return links.map((link): IAutoMovieRigidTransform => {
          const heading: number =
            link.heading + amplitude * Math.cos(phase - link.phase);
          const frame: IAutoMovieRigidTransform = {
            position: { x: side.x * lateral, y: side.y * lateral, z },
            rotation: about((heading * 180) / Math.PI),
          };
          lateral -= link.length * Math.sin(heading);
          z -= link.length * Math.cos(heading);
          return frame;
        });
      },
      stretch: (): number[] => links.map((): number => 1),
      rate: (t: number): IAutoMovieVector3[] => {
        const phase: number = clock.temporal(t);
        let lateral: number = 0;
        let z: number = 0;
        return links.map((link): IAutoMovieVector3 => {
          const velocity: IAutoMovieVector3 = {
            x: side.x * lateral,
            y: side.y * lateral,
            z,
          };
          const angle: number = phase - link.phase;
          const heading: number = link.heading + amplitude * Math.cos(angle);
          const speed: number = link.length * angularRate * Math.sin(angle);
          lateral -= speed * Math.cos(heading);
          z += speed * Math.sin(heading);
          return velocity;
        });
      },
      turns: (): IAutoMovieEngineMotionChainWave.ITurn[] =>
        serpenoidTurns(links, amplitude, clock),
    },
  };
}
