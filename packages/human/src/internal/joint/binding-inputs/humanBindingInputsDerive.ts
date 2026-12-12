import type {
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
): IAutoMovieHumanBindingInputs.IInputs {
  const joints: IAutoMovieHumanJointCentres.IJoint[] =
    humanJointCentresDerive(calibration);
  const skin: IAutoMovieHumanChainRings[] = humanBindingInputsRings(
    calibration,
    null,
  );

  // The neutral reads the body's level chains from the rings already sampled
  // for binding at the same stations and phases.
  const neutralRings: IAutoMovieHumanChainRings[] = skin.filter(
    (ring: IAutoMovieHumanChainRings): boolean =>
      HUMAN_NEUTRAL_LEVEL.test(ring.chain),
  );
  const neutral: IAutoMovieHumanNeutral.IOutput =
    humanNeutralDerive(neutralRings, joints);
  return {
    scale,
    stature: calibration.stature,
    joints,
    rings: skin,
    neutral,
    turns: humanJointTurnDerive(neutral, joints),
    crotch: humanCrotchBindingHeight(calibration, scale),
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
              ((calibration.mouth.stomion - calibration.mouth.menton[1]) / 2) *
              scale,
          },
  };
}
