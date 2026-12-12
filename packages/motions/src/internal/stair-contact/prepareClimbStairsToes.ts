import { AutoMovieEngineRomTolerance } from "@automovie/engine";
import type { AutoMovieHumanSide } from "@automovie/interface";

import {
  HUMAN_ARM_TRAJECTORY_STEP,
} from "../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import {
  prepareHumanSampledTracks,
} from "../posture-curves/sampling/prepareHumanSampledTracks";
import type { IClimbStairsToesScope } from "./IClimbStairsToesScope";
import type { IToeSample } from "./prepare-climb-stairs-toes/IToeSample";
import type { RockedFlexion } from "./prepare-climb-stairs-toes/RockedFlexion";
import { prepareFlexion } from "./prepare-climb-stairs-toes/prepareFlexion";

/**
 * A stair climb's toe extension at each second: as the other foot takes the
 * weight, the heel can rise around its fixed forefoot before toe-off, and the
 * same rocker (`climbStairsRocker`) follows the swing and settles as the newly
 * landed foot accepts weight. The rocker's heel-rise search runs only here, on
 * the standing posture the climb writes over, at knots AutoKnots places
 * (Vitenti et al. 2024, arXiv:2412.13423) to the rocker's angular resolution
 * (`AutoMovieEngineRomTolerance`); each foot's extension is read between them from a trajectory
 * split at its own toe-offs and tread contacts (`prepareHumanSampledTracks`),
 * so a read searches nothing.
 * Parameter scope: The climb's prints, frames, loads and rockers.
 * Returns: Each foot's toe extension at a second, degrees.
 */
export function prepareClimbStairsToes(
  scope: IClimbStairsToesScope,
): Record<AutoMovieHumanSide, (t: number) => number[]> {
  const {
    end,
    breaks,
    frameAt,
    rightLoad,
    rockers,
  }: IClimbStairsToesScope = scope;
  const left: RockedFlexion = prepareFlexion(rockers.left);
  const right: RockedFlexion = prepareFlexion(rockers.right);
  const flexion: Record<AutoMovieHumanSide, RockedFlexion> = { left, right };
  const [ofLeft, ofRight] = prepareHumanSampledTracks<IToeSample>(
    (["left", "right"] as const).map((side) => ({
      start: 0,
      end,
      breaks: breaks[side],
      tolerance: {
        kind: "absolute" as const,
        absolute: AutoMovieEngineRomTolerance,
      },
      step: HUMAN_ARM_TRAJECTORY_STEP,
      value: ({ frame: { feet, hips }, load }: IToeSample) => [
        flexion[side](feet[side], hips[side], side === "left" ? 1 - load : load),
      ],
    })),
    (t) => ({ frame: frameAt(t), load: rightLoad(t) }),
  );
  return { left: ofLeft!, right: ofRight! };
}
