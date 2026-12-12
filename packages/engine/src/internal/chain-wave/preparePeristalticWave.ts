import type {
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IAutoMovieEngineMotionChainWave } from "../../motion/IAutoMovieEngineMotionChainWave";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import type { IWaveClock } from "../motion-chain/IWaveClock";
import { refuseKernel } from "../motion-validation/refuseKernel";
import type { IPeristalticLink } from "./IPeristalticLink";
import { axialFrame } from "./axialFrame";
import { straightTurns } from "./straightTurns";

/**
 * Prepares axial shortening in the chain's local frame.
 *
 * The periodic cosine uses the Sine::in_out curve from Godot (MIT), revision
 * 8bcb7986fa6b08727bac7d1db32920af445bf508, scene/animation/easing_equations.h.
 * Each half cycle eases between rest and maximum shortening. Summing the
 * shortened lengths and their derivatives places the following link starts.
 */
export function preparePeristalticWave(
  distances: readonly number[],
  strain: number,
  clock: IWaveClock,
):
  | IAutoMovieResult.ISuccess<IAutoMovieEngineMotionChainWave.IPrepared, never>
  | IKernelRefusal<IAutoMovieEngineMotionChainWave.RefusalKind> {
  const minimumRatio: number = 1 - strain;
  const strainRate: number = (clock.omega / 2) * strain;
  const finalStart: number = distances[distances.length - 2]!;
  // The leading-point rate can overflow.
  if (Math.abs(finalStart * strainRate) === Infinity)
    return refuseKernel(
      "amplitude",
      "strain",
      strain,
      "Lower strain or frequency until the leading-point rates are finite.",
    );

  const links: IPeristalticLink[] = [];
  for (let i: number = 1; i < distances.length; ++i) {
    const start: number = distances[i - 1]!;
    const length: number = distances[i]! - start;
    if (start + length * minimumRatio <= start)
      return refuseKernel(
        "amplitude",
        "strain",
        strain,
        `Lower strain until link ${i - 1} has a representable shortened length.`,
      );
    links.push({ length, phase: clock.spatial(start + length / 2) });
  }
  const linksWithSuccessor: readonly IPeristalticLink[] = links.slice(0, -1);
  const rates: readonly number[] = linksWithSuccessor.map(
    (link): number => link.length * strainRate,
  );
  const halfStrain: number = strain / 2;
  function ratio(phase: number): number {
    return 1 - halfStrain * (1 - Math.cos(phase));
  }
  return {
    success: true,
    value: {
      speed: clock.speed,
      advance: 0,
      at: (t: number): IAutoMovieRigidTransform[] => {
        const phase: number = clock.temporal(t);
        const frames: IAutoMovieRigidTransform[] = [axialFrame(0)];
        let z: number = 0;
        for (const link of linksWithSuccessor) {
          z -= link.length * ratio(phase - link.phase);
          frames.push(axialFrame(z));
        }
        return frames;
      },
      stretch: (t: number): number[] => {
        const phase: number = clock.temporal(t);
        return links.map((link): number => ratio(phase - link.phase));
      },
      rate: (t: number): IAutoMovieVector3[] => {
        const phase: number = clock.temporal(t);
        const velocities: IAutoMovieVector3[] = [{ x: 0, y: 0, z: 0 }];
        let z: number = 0;
        for (let i: number = 0; i < linksWithSuccessor.length; ++i) {
          z += rates[i]! * Math.sin(phase - linksWithSuccessor[i]!.phase);
          velocities.push({ x: 0, y: 0, z });
        }
        return velocities;
      },
      turns: (): IAutoMovieEngineMotionChainWave.ITurn[] =>
        straightTurns(linksWithSuccessor.length),
    },
  };
}
