import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanTrunkInputs,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanTrunkConstructionLoft } from "./humanTrunkConstructionLoft";
import { humanTrunkConstructionPrepare } from "./humanTrunkConstructionPrepare";

/**
 * Calibration with the trunk's rows replaced, or added when it holds none.
 *
 * @param calibration Calibration holding the neck chain `head`.
 * @param inputs Tapes, paths and controls in calibration millimetres.
 * @param floor Height of the crotch in calibration millimetres.
 * @returns The calibration with `trunk` and `upper`, and the diagnostics of any trunk feature that broke its contract and was left out.
 */
export function humanTrunkConstructionApply(
  calibration: IAutoMovieHumanBodyCalibration,
  inputs: IAutoMovieHumanTrunkInputs,
  floor: number,
): IAutoMovieResult<IAutoMovieHumanBodyCalibration, IAutoMovieGeometryError, null> {
  return humanTrunkConstructionLoft(
    humanTrunkConstructionPrepare(calibration, inputs, floor),
  );
}
