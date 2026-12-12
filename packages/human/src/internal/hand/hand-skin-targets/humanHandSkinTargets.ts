import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanBranchEvent,
  IAutoMovieHumanHandDigit,
  IAutoMovieHumanHandFinger,
  IAutoMovieHumanHandForm,
  IAutoMovieHumanHandMeasures,
  IAutoMovieHumanHandSkinTargets,
  IAutoMovieHumanKnuckleSection,
  IAutoMovieHumanSurfacePole,
  IAutoMovieLoftChain,
  IAutoMovieResult,
  IAutoMovieSolidMesh,
} from "@automovie/interface";

import "../../../generation/AutoMovieHumanHandDigitChain";
import "../../../generation/AutoMovieHumanHandEvents";
import "../../../generation/AutoMovieHumanHandFingers";
import "../../../generation/AutoMovieHumanHandMap";
import "../../../generation/AutoMovieHumanHandPalm";
import "../../../generation/AutoMovieHumanHandSolve";
import { HUMAN_ARM_PRIOR_PRIOR } from "../../arm/arm-prior/HUMAN_ARM_PRIOR_PRIOR";
import { humanBodySurfaceMesh } from "../../body-surface/body-surface/humanBodySurfaceMesh";
import { humanHandDigitChainFingerOf } from "../../digit/hand-digit-chain/humanHandDigitChainFingerOf";
import { humanHandFingersDigitsOf } from "../../digit/hand-fingers/humanHandFingersDigitsOf";
import { humanHandEvents } from "../hand-events/humanHandEvents";
import { humanHandMapHandPoint } from "../hand-map/humanHandMapHandPoint";
import { humanHandPalmPalmOf } from "../hand-palm/humanHandPalmPalmOf";
import { humanHandSolve } from "../hand-solve/humanHandSolve";
import { humanKnuckleSectionMeasure } from "../knuckle-section/humanKnuckleSectionMeasure";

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
 */
export function humanHandSkinTargets(
  calibration: IAutoMovieHumanBodyCalibration,
  hand: IAutoMovieHumanHandForm,
  given: IAutoMovieHumanHandMeasures,
  circumference: number,
  wristTape: number,
  makeArm: IAutoMovieHumanHandSkinTargets.SkinTargetsMakeArm,
): IAutoMovieResult<
  IAutoMovieHumanHandSkinTargets.ISkinTargetsResult,
  IAutoMovieSolidMesh.IError
> {
  const SKIN_ROUNDS: number = 2;
  const warnings: IAutoMovieSolidMesh.IError[] = [];
  const targets: IAutoMovieHumanHandSkinTargets.ISkinTargetsResult = {
    breadth: given.breadth,
    girth: circumference,
  };
  const events: IAutoMovieHumanBranchEvent[] =
    humanHandEvents(hand).filter(
      (event: IAutoMovieHumanBranchEvent): boolean => event.parent === "hand.left.1",
    );
  for (let round: number = 0; round < SKIN_ROUNDS; round++) {
    const { measures, law, joints }: ReturnType<typeof humanHandSolve> = humanHandSolve(
      hand,
      given,
      circumference,
      wristTape,
      makeArm,
      targets,
      calibration.diagnostics,
    );
    function map(q: readonly [number, number, number]): AutoMovieVector3Tuple {
      return humanHandMapHandPoint(q, measures, law.wrist);
    }
    const fingers: IAutoMovieHumanHandFinger[] = humanHandFingersDigitsOf(
      hand,
      measures,
      law,
      joints,
    );
    const chains: IAutoMovieLoftChain[] = [
      humanHandPalmPalmOf(hand, map, "left", 1),
      ...hand.digits
        .slice(1)
        .map(
          (d: IAutoMovieHumanHandDigit, i: number): IAutoMovieLoftChain =>
            humanHandDigitChainFingerOf(d, i + 1, fingers[i + 1]!, "left", 1),
        ),
    ];
    // Breadth and tape need the complete mesh, but no shading field.
    const built: ReturnType<typeof humanBodySurfaceMesh> = humanBodySurfaceMesh({
      stature: calibration.stature,
      diagnostics: calibration.diagnostics,
      chains,
      events,
      poles: hand.digits.slice(1).map(
        (
          _: IAutoMovieHumanHandDigit,
          i: number,
        ): IAutoMovieHumanSurfacePole => ({
          chain: HUMAN_ARM_PRIOR_PRIOR.hand.digits[
            i + 1
          ]!.name.replace("{side}", "left"),
          end: "bottom",
          critical: true,
          point: fingers[i + 1]!.pole,
        }),
      ),
      apertures: [],
      eyes: [],
    });
    if (built.warnings !== undefined) warnings.push(...built.warnings);
    if (!built.success)
      return { success: false, value: targets, errors: built.errors, warnings };
    const skin: IAutoMovieHumanKnuckleSection.IMeasure =
      humanKnuckleSectionMeasure(
        built.value.context.mesh.positions,
        built.value.context.mesh.indices,
        [joints.mcps[1]!, joints.mcps[2]!, joints.mcps[4]!],
        law.crease,
      );
    targets.breadth *= given.breadth / skin.breadth;
    targets.girth *= circumference / skin.girth;
  }
  return { success: true, value: targets, warnings };
}
