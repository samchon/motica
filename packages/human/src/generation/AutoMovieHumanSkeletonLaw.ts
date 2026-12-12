import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanCalibrationBone,
  IAutoMovieHumanSkeletonLaw,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSkeletonLawBody } from "../internal/kinematics/skeleton-law/humanSkeletonLawBody";
import { humanSkeletonLawComplete } from "../internal/kinematics/skeleton-law/humanSkeletonLawComplete";
import { humanSkeletonLawDefine } from "../internal/kinematics/skeleton-law/humanSkeletonLawDefine";
import { humanSkeletonLawDerive } from "../internal/kinematics/skeleton-law/humanSkeletonLawDerive";

/**
 * The bind skeleton, placed by rule before any limb is lofted, in calibration
 * millimetres (forward +X, up +Y, left +Z, floor at y = 0).
 *
 * The head lane publishes its own joint and eye references. The trunk's
 * defining landmarks place the spine, shoulders and sagittal hip datum. Limb
 * bones then come from public dimensions and their own pure laws:
 *
 * - Arm: ArmBones.place converts the public landmark lengths into joint centres
 *   on the shared bind directions, starting at the glenohumeral centre.
 * - Hand: HandBones places metacarpals and phalanges from hand dimensions and
 *   explicit measured ratios or conventions, without a meshed palm solve.
 * - Leg: `AutoMovieHumanLegBones`: the hip by Hara's lateral place under the
 *   body's defining sagittal axis, the knee on the hip-to-ankle line, and the
 *   ankle at the lateral malleolus under the stance.
 * - Foot and toes: the foot's own centres (`AutoMovieHumanFootBones.of`), the
 *   ankle at the person's lateral malleolus height, moved under the stance.
 *
 * The limbs' skins then read their joints from here, so the skeleton comes
 * before the skin. Rules marked as conventions in `docs/anatomy/joint-range.md`
 * have no measured source.
 */
export namespace AutoMovieHumanSkeletonLaw {
  /**
   * Preserve the existing bones-only reader while production consumes the
   * complete anatomical definition.
   *
   * @evidence contracts/common.md#principled-implementation Returns the bones of the same pure source definition.
   * @evidence contracts/common.md#clear-and-simple-design One wrapper retains the existing array contract.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts No skin solve or second skeleton rule is introduced.
   * @evidence contracts/common.md#meaningful-documentation Names the complete source owner and the retained bones-only boundary.
   * @evidence contracts/performance.md#efficient-algorithms Delegates once to the fixed-size anatomy placement.
   * @evidence contracts/performance.md#reuse-equivalent-work Reuses the actual definition result rather than deriving a parallel skeleton.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Returns call-owned bones and retains no source globally.
   */
  export function derive(
    root: IAutoMovieHumanBodyCalibration,
    inputs: IAutoMovieHumanSkeletonLaw.IInputs,
  ): IAutoMovieResult<IAutoMovieHumanCalibrationBone[], IAutoMovieGeometryError, null> {
    return humanSkeletonLawDerive(root, inputs);
  }

  /**
   * Place every bone and retain the actual hand sources that own its joints.
   *
   * @param root Stature and the diagnostic sink; no source chain, event or pole
   *   is read.
   * @param inputs The limbs' inputs in calibration millimetres.
   * @returns Bones in parent-before-child order and their identical sided hand
   *   definitions.
   * @evidence contracts/common.md#principled-implementation Uses generating head/trunk references and pure limb anatomy before skin, retaining each hand's actual material frame beside its bind joints.
   * @evidence contracts/common.md#clear-and-simple-design One anatomical record supplies both skeleton and original body-curve consumers.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts No polygon/ray/skin readback or normal reconstructed from already flexed phalanges places a hand.
   * @evidence contracts/common.md#meaningful-documentation Separates calibration units, joint definitions, bind conventions and retained source material directions.
   * @evidence contracts/performance.md#efficient-algorithms Places a fixed anatomical manifest with fixed-size vector arithmetic and source lookups.
   * @evidence contracts/performance.md#reuse-equivalent-work The same hand records produce bind joints and the ten digit source definitions.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Returns owned bones and source records without a global cache or retained calibration.
   */
  export function define(
    root: IAutoMovieHumanBodyCalibration,
    inputs: IAutoMovieHumanSkeletonLaw.IInputs,
  ): IAutoMovieResult<IAutoMovieHumanSkeletonLaw.IOutput, IAutoMovieGeometryError, null> {
    return humanSkeletonLawDefine(root, inputs);
  }

  /**
   * Place only body-owned bones from public limb inputs and the common neck
   * datum.
   *
   * @evidence contracts/common.md#principled-implementation Uses the identical body placement rules as define, with a shared neck datum instead of a completed head or eye source.
   * @evidence contracts/common.md#clear-and-simple-design The common builder owns all body arithmetic; full define separately adds actual head-owned neck/atlas/head/jaw/eye bones.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts No fake head/eyes, source readback, nominal zero joint, changed rest frame or copied pose replaces a dependency.
   * @evidence contracts/common.md#meaningful-documentation The result is the body-owned subset, not a completed whole-person skeleton or binding.
   * @evidence contracts/performance.md#efficient-algorithms Executes fixed-size anatomical vector work without head, curve, loft or mesh preparation.
   * @evidence contracts/performance.md#reuse-equivalent-work Both production and scoped originals use the same body builder and actual hand records.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Returns caller-owned body bone/hand records and retains no parent source or global state.
   */
  export function body(
    root: Pick<IAutoMovieHumanBodyCalibration, "stature" | "diagnostics">,
    inputs: IAutoMovieHumanSkeletonLaw.IBodyInputs,
  ): IAutoMovieResult<IAutoMovieHumanSkeletonLaw.IOutput, IAutoMovieGeometryError, null> {
    return humanSkeletonLawBody(root, inputs);
  }

  /**
   * Add only actual head-owned bones to an existing body definition. The body's
   * bone objects and both hand/material records retain identity. Head bones
   * follow chest before its existing limb children, preserving the original
   * parent-before-child ordering and bind frame arithmetic.
   */
  export function complete(
    body: IAutoMovieHumanSkeletonLaw.IOutput,
    head: IAutoMovieHumanSkeletonLaw.IInputs["head"],
    S: number,
  ): IAutoMovieHumanSkeletonLaw.IOutput {
    return humanSkeletonLawComplete(body, head, S);
  }
}
