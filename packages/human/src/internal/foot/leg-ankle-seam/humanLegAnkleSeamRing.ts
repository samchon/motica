import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { HUMAN_LEG_SAMPLING_PHASES } from "../../leg/leg-sampling/HUMAN_LEG_SAMPLING_PHASES";

/**
 * The foot's top ring, world.
 *
 * @param calibration Calibration holding the foot chains.
 * @param side The leg's side.
 * @returns The ring at the leg's phases, one point per phase.
 */
export function humanLegAnkleSeamRing(
  calibration: IAutoMovieHumanBodyCalibration,
  side: "left" | "right",
): AutoMovieVector3Tuple[] {
  const foot: IAutoMovieLoftChain = calibration.chains.find(
    (c: IAutoMovieLoftChain): boolean => c.name === `foot.${side}`,
  )!;
  return humanCalibratedValue(AutoMovieEngineLoftChain.ring(
    foot,
    foot.layers[foot.layers.length - 1]!.y,
    HUMAN_LEG_SAMPLING_PHASES,
  ));
}
