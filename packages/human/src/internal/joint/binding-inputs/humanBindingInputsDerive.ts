import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanBindingInputs,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanChainRings,
  IAutoMovieHumanJointCentres,
  IAutoMovieHumanNeutral,
} from "@automovie/interface";

import { humanCrotchBindingHeight } from "../../anatomical-support/crotch-binding/humanCrotchBindingHeight";
import { HUMAN_NEUTRAL_LEVEL } from "../../rest-pose/neutral/HUMAN_NEUTRAL_LEVEL";
import { humanNeutralDerive } from "../../rest-pose/neutral/humanNeutralDerive";
import { humanJointCentresDerive } from "../joint-centres/humanJointCentresDerive";
import { humanJointTurnDerive } from "../joint-turn/humanJointTurnDerive";
import { humanBindingInputsRings } from "./humanBindingInputsRings";

/**
 * Derive a body's binding inputs.
 *
 * @param calibration The body.
 * @param scale Metres per calibration millimetre.
 * @returns The inputs.
 */
export function humanBindingInputsDerive(
  calibration: IAutoMovieHumanBodyCalibration,
  scale: number,
): IAutoMovieResult<IAutoMovieHumanBindingInputs.IInputs, IAutoMovieGeometryError, null> {
  const centres: ReturnType<typeof humanJointCentresDerive> = humanJointCentresDerive(calibration);
  if (!centres.success) return centres;
  const joints: IAutoMovieHumanJointCentres.IJoint[] = centres.value;
  const sampled: ReturnType<typeof humanBindingInputsRings> = humanBindingInputsRings(calibration, null);
  const warnings: IAutoMovieGeometryError[] = [...(centres.warnings ?? []), ...(sampled.warnings ?? [])];
  if (!sampled.success) return { ...sampled, warnings };
  const skin: IAutoMovieHumanChainRings[] = sampled.value;
  const height: ReturnType<typeof humanCrotchBindingHeight> = humanCrotchBindingHeight(calibration, scale);
  if (height.warnings !== undefined) warnings.push(...height.warnings);
  if (!height.success) return { ...height, warnings };

  // The neutral reads the body's level chains from the rings already sampled
  // for binding at the same stations and phases.
  const neutralRings: IAutoMovieHumanChainRings[] = skin.filter(
    (ring: IAutoMovieHumanChainRings): boolean =>
      HUMAN_NEUTRAL_LEVEL.test(ring.chain),
  );
  const neutral: IAutoMovieHumanNeutral.IOutput =
    humanNeutralDerive(neutralRings, joints);
  const value: IAutoMovieHumanBindingInputs.IInputs = {
    scale,
    stature: calibration.stature,
    joints,
    rings: skin,
    neutral,
    turns: humanJointTurnDerive(neutral, joints),
    crotch: height.value,
    lips:
      calibration.mouth === undefined ||
      !calibration.apertures.some(
        (a: IAutoMovieHumanBodyCalibration["apertures"][number]): boolean =>
          a.name === "mouth",
      )
        ? null
        : {
            contact: calibration.mouth.contact.map(
              (y: number): number => y * scale,
            ),
            width: calibration.mouth.width * scale,

            // Past the cheilia the cheek's skin between the maxilla and the
            // mandible's body takes the jaw's turn: half the stomion's
            // height over the menton. The jaw's own ramp, a 7 mm half,
            // stretched the skin round the commissure more than three times
            // under a 20 mm opening on every person.
            wide:
              ((calibration.mouth.stomion - calibration.mouth.menton) / 2) *
              scale,
          },
  };
  return { success: true, value, warnings };
}
