import type {
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanHandForm,
  IAutoMovieHumanHandMeasures,
  IAutoMovieHumanHandSkinTargets,
} from "@automovie/interface";

import { humanHandSkinTargets } from "../internal/hand/hand-skin-targets/humanHandSkinTargets";

/**
 * What the solve's knuckle section, read on the chains, must measure for the
 * meshed skin to measure the hand's breadth and circumference: the hand is
 * solved, its palm and fingers are meshed by the body's own surface, the
 * skin's section is measured and the targets move by the skin's ratio to the
 * inputs.
 */
export namespace AutoMovieHumanHandSkinTargets {
  /**
   * What the solve's knuckle section, read on the palm's rings and the border
   * fingers' roots, must measure for the meshed skin to measure the breadth
   * and the hand tape.
   *
   * The skin at the knuckles is the palm's and, at its borders, the webs'
   * columns out to the index and little fingers' roots, which the surface
   * builds after the chains; read on the chains alone the breadth missed by
   * -5 to +4 mm, depending on how the border was approximated. So the hand is
   * solved, its palm and fingers are meshed by the body's own surface, the
   * skin's section is measured ({@link AutoMovieHumanKnuckleSection}), and the
   * solve's targets move by the skin's ratio to the inputs, in
   * two rounds; the ratio of skin to chain changes little with
   * the scales, so each round shrinks the miss severalfold. Measured in the
   * left frame for either side, since the right is its reflection.
   *
   * @returns The last measured targets if a round cannot form its mesh.
   */
  export function skinTargets(
    calibration: IAutoMovieHumanBodyCalibration,
    hand: IAutoMovieHumanHandForm,
    given: IAutoMovieHumanHandMeasures,
    circumference: number,
    wristTape: number,
    makeArm: IAutoMovieHumanHandSkinTargets.SkinTargetsMakeArm,
  ): ReturnType<typeof humanHandSkinTargets> {
    return humanHandSkinTargets(
      calibration,
      hand,
      given,
      circumference,
      wristTape,
      makeArm,
    );
  }
}
