import type {
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import type {
  IHumanPosturePreparationPlaced,
} from "./IHumanPosturePreparationPlaced";

/**
 * The readers of postures with a flight's rotation.
 */
export interface IJumpAirborneTurningReaders {
  /**
   * A posture in flight with the rotation handed back, unchanged outside the
   * flight; from touchdown the landing's offset (`landed`) carries it.
   * Parameter placed: The posture placed in flight, with its solve.
   * Parameter t: The jump's time.
   * Parameter centre: The prepared world centre of mass at that time.
   * Returns: The posture and its solve, turned.
   */
  flown: (
    placed: IHumanPosturePreparationPlaced,
    t: number,
    centre: IAutoMovieVector3,
  ) => IHumanPosturePreparationPlaced;

  /**
   * A landing posture carrying the flight's touchdown attitude away: the
   * laws' own rule at a change of motion (Bollo 2018, inertialization). The
   * turn the flight hands back at touchdown, its residual from the landing's
   * unturned attitude decays on Bollo's quintic (`inertializeOffset`) over
   * the landing's absorption, from touchdown to settled, as a rigid turn
   * about the touchdown centre. The two-foot contact arrests the free-flight
   * angular rate at the impact. A posture rotation turns the root and the
   * free goals only, so the planted feet keep their places and the legs are
   * re-solved onto them.
   * Parameter posture: The landing posture.
   * Parameter t: The jump's time.
   * Returns: The posture, turned by the decaying offset, or unchanged outside
   * the absorption, without a handed-back turn or with an admitted turned
   * stance.
   */
  landed: (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ) => IAutoMovieMotionHumanPosture;
}
