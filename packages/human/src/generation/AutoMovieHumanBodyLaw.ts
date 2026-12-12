import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyLaw,
  IAutoMovieResult,
  IAutoMovieHumanBodyPreparation,
  IAutoMovieHumanBodySources,
  IAutoMovieHumanFootConstruction,
  IAutoMovieHumanHeadInputs,
  IAutoMovieHumanParameters,
} from "@automovie/interface";

import { humanBodyLawCalibrate } from "../internal/body-anatomy/body-law/humanBodyLawCalibrate";
import { humanBodyLawDefine } from "../internal/body-anatomy/body-law/humanBodyLawDefine";
import { humanBodyLawFootDimensions } from "../internal/body-anatomy/body-law/humanBodyLawFootDimensions";
import { humanBodyLawHeadInputs } from "../internal/body-anatomy/body-law/humanBodyLawHeadInputs";
import { humanBodyLawLimbInputs } from "../internal/body-anatomy/body-law/humanBodyLawLimbInputs";
import { humanBodyLawPrepare } from "../internal/body-anatomy/body-law/humanBodyLawPrepare";
import { humanBodyLawPrepareSources } from "../internal/body-anatomy/body-law/humanBodyLawPrepareSources";
import { humanBodyLawSlider } from "../internal/body-anatomy/body-law/humanBodyLawSlider";

/**
 * The law from the public parameters to the body the generator lofts.
 *
 * Each original is authored in its own local section/parameter frame. Shared
 * anatomical datum and complete boundary descriptors place adjoining sources
 * without acquiring a completed neighbour. Assembly, actual raw lofts and final
 * calibration are separate explicit consumers.
 *
 * An unknown input takes the default `AutoMovieHumanBodyAnatomy.resolve`
 * derives from the person's own inputs and the surveys.
 */
export namespace AutoMovieHumanBodyLaw {
  /**
   * Resolve the exact production limb inputs without generating a body. This
   * lets source-curve checks read the same identity/units as calibration.
   *
   * @evidence contracts/common.md#principled-implementation Uses the same anatomy resolver and input conversion functions as calibrate; no generated geometry is queried.
   * @evidence contracts/common.md#clear-and-simple-design One record exposes the actual pre-skin definitions to production and curve inspection.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Supplied bilateral dimensions retain their own side and units without fixture overrides.
   * @evidence contracts/common.md#meaningful-documentation Separates input resolution from construction and states calibration units.
   * @evidence contracts/performance.md#efficient-algorithms Resolves fixed-size records without lofting any part or realizing a skin.
   * @evidence contracts/performance.md#reuse-equivalent-work Calibrate consumes this exact record instead of repeating a parallel input definition.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Returns owned input records and retains no person or generated object.
   */
  export function limbInputs(
    params: IAutoMovieHumanParameters,
  ): IAutoMovieHumanBodyLaw.ILimbInputs {
    return humanBodyLawLimbInputs(params);
  }

  /**
   * Resolve direct common anatomical definitions and explicit original
   * factories. Required neck constraints remain inside this call; requesting a
   * head, trunk constraint, raw chain or production assembly owns its
   * additional work.
   *
   * @param params Public input.
   * @returns Common local boundary/world frame and explicit family requests; no
   *   completed head, whole bind or tree.
   * @evidence contracts/common.md#principled-implementation Shares actual input/datum/section definitions with both original factories and explicit production completion.
   * @evidence contracts/common.md#clear-and-simple-design Separates common constraints, requested original families, placement completion and solid realization.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Uses actual production inputs and builders without substitute geometry, fixtures or fake completion.
   * @evidence contracts/common.md#meaningful-documentation Separates source diagnostics and anatomical placement from final joins and skin.
   * @evidence contracts/performance.md#efficient-algorithms Prepares actual common neck controls and their complete boundary; head calipers, trunk solve, body bones and raw remain explicit requests with separately observed costs.
   * @evidence contracts/performance.md#reuse-equivalent-work Full production completes these same definitions and explicit factories; no original reader acquires a whole neighbour to obtain a boundary.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Returns call-owned records and retains no person or generated body globally.
   */
  export function prepareSources(
    params: IAutoMovieHumanParameters,
  ): IAutoMovieHumanBodySources.IOriginal {
    return humanBodyLawPrepareSources(params);
  }

  /**
   * Complete production metadata from the same common context; head and whole
   * bind records are explicitly requested here.
   */
  export function prepare(
    params: IAutoMovieHumanParameters,
    original?: IAutoMovieHumanBodySources.IOriginal,
  ): IAutoMovieResult<IAutoMovieHumanBodyPreparation.IOutput, IAutoMovieGeometryError, null> {
    return humanBodyLawPrepare(params, original);
  }

  /**
   * Compose the complete production definition from one canonical preparation.
   * Regional exceptions remain original failures; callers observing only an
   * independent source use prepareSources and its actual original factories
   * instead.
   */
  export function define(
    params: IAutoMovieHumanParameters,
    prepared?: IAutoMovieHumanBodyPreparation.IOutput,
  ): IAutoMovieResult<IAutoMovieHumanBodyLaw.IDefinition, IAutoMovieGeometryError, null> {
    return humanBodyLawDefine(params, prepared);
  }

  /**
   * Complete the normal calibration by realizing its exact shared source
   * definition.
   *
   * @evidence contracts/common.md#principled-implementation Realizes the identical definition root and preserves the existing complete calibration fields.
   * @evidence contracts/common.md#clear-and-simple-design Keeps source assembly and full realization sequential and explicit.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Always performs full realization; the source inspection path is a separate typed definition.
   * @evidence contracts/common.md#meaningful-documentation Names the shared stage without presenting it as a completed body.
   * @evidence contracts/performance.md#efficient-algorithms Builds the source once and realizes it once.
   * @evidence contracts/performance.md#reuse-equivalent-work Reuses source metadata, head composition and bind joints directly.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Publishes fresh calibration records without retaining the definition globally.
   */
  export function calibrate(
    params: IAutoMovieHumanParameters,
  ): IAutoMovieResult<IAutoMovieHumanBodyLaw.IOutput, IAutoMovieGeometryError, null> {
    return humanBodyLawCalibrate(params);
  }

  /**
   * Resolve the same foot dimensions as construction, in world millimetres,
   * without generating skin.
   */
  export function footDimensions(
    params: IAutoMovieHumanParameters,
  ): IAutoMovieHumanFootConstruction.IInputs {
    return humanBodyLawFootDimensions(params);
  }

  /**
   * A shape prior's coordinate, derived from the person's measures: the shape
   * priors were fitted on three coordinates with no published definition, which
   * are no longer inputs. `masculineFeminine` is the end of the person's sex
   * ({@link AutoMovieHumanBodyAnatomy.sexCoordinate}), `fat` the adiposity the
   * measured fat percentage implies
   * ({@link AutoMovieHumanBodyAnatomy.adiposity}), and `muscularity` the priors'
   * mean body, zero: no published measure of lean mass is an input, and the
   * limbs' muscle follows their measured girths.
   *
   * @param params Public input.
   * @param name The coordinate.
   * @returns Its value, -1 to 1.
   */
  export function slider(
    params: IAutoMovieHumanParameters,
    name: "fat" | "muscularity" | "masculineFeminine",
  ): number {
    return humanBodyLawSlider(params, name);
  }

  /**
   * The head's inputs of a person, as {@link calibrate} builds the head: the
   * head identity, stature, neck length (the control, else its default from the
   * cervicale height), infrathyroid girth, base tape and three resolved neck
   * landmark heights, common ankle-relative C7 and the sex and fat sliders.
   * These direct inputs need no crotch/leg construction. Front neck X is a
   * dependent point of the shared base-path family, not a supplied section
   * maximum. Named heights do not assert a horizontal base section. The
   * standalone head and body consume this same generating input boundary.
   *
   * @param params Public input.
   * @returns The head construction's inputs, world mm.
   */
  export function headInputs(
    params: IAutoMovieHumanParameters,
  ): IAutoMovieHumanHeadInputs {
    return humanBodyLawHeadInputs(params);
  }
}
