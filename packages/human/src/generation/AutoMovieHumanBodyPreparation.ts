import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyLane,
  IAutoMovieHumanBodyLaw,
  IAutoMovieHumanBodyPreparation,
  IAutoMovieHumanBodySources,
  IAutoMovieHumanParameters,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieHumanSourceRealization,
  IAutoMovieHumanTrunkBuild,
  IAutoMovieHumanTrunkInputs,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodyPreparationBodyInput } from "../internal/body-anatomy/body-preparation/humanBodyPreparationBodyInput";
import { humanBodyPreparationComplete } from "../internal/body-anatomy/body-preparation/humanBodyPreparationComplete";
import { humanBodyPreparationLoft } from "../internal/body-anatomy/body-preparation/humanBodyPreparationLoft";
import { humanBodyPreparationOf } from "../internal/body-anatomy/body-preparation/humanBodyPreparationOf";
import { humanBodyPreparationOriginal } from "../internal/body-anatomy/body-preparation/humanBodyPreparationOriginal";
import { humanBodyPreparationPrepareSources } from "../internal/body-anatomy/body-preparation/humanBodyPreparationPrepareSources";
import { humanBodyPreparationTrunkInputs } from "../internal/body-anatomy/body-preparation/humanBodyPreparationTrunkInputs";
import { humanBodyPreparationTrunkSource } from "../internal/body-anatomy/body-preparation/humanBodyPreparationTrunkSource";

/**
 * Requested original factories and explicit production completion.
 * The common local section and world frame precede either adjoining source.
 * Production adds actual head-owned bind records; only an explicit raw method
 * obtains a chain. Original lookup assembles no body tree or final skin.
 */
export namespace AutoMovieHumanBodyPreparation {
  /** Resolve the original common definitions without requesting head, body tree or raw geometry. */
  export function prepareSources(
    input: IAutoMovieHumanBodySources.IInput,
  ): IAutoMovieHumanBodySources.IOriginal {
    return humanBodyPreparationPrepareSources(input);
  }

  /** Explicit production preparation adds actual head/eye and whole bind records, before tree assembly. */
  export function of(
    input: IAutoMovieHumanBodySources.IInput,
  ): IAutoMovieResult<IAutoMovieHumanBodyPreparation.IOutput, IAutoMovieGeometryError, null> {
    return humanBodyPreparationOf(input);
  }

  /** Explicitly add actual head/eye and full skeleton metadata to the same originals; no raw request is made. */
  export function complete(
    original: IAutoMovieHumanBodySources.IOriginal,
  ): IAutoMovieResult<IAutoMovieHumanBodyPreparation.IOutput, IAutoMovieGeometryError, null> {
    return humanBodyPreparationComplete(original);
  }

  /** Prepare the same lazy original factories, without evaluating unrelated siblings. */
  export function bodyInput(
    context: IAutoMovieHumanBodySources.IOriginal,
  ): IAutoMovieResult<IAutoMovieHumanBodyLane.IInput, IAutoMovieGeometryError, null> {
    return humanBodyPreparationBodyInput(context);
  }

  /** The production's two original tape passes, without raw lofts or face composition. */
  export function trunkSource(
    context: IAutoMovieHumanBodySources.IOriginal,
    input?: IAutoMovieHumanBodyLane.IInput,
  ): IAutoMovieResult<IAutoMovieHumanTrunkBuild.IOutput, IAutoMovieGeometryError, null> {
    return humanBodyPreparationTrunkSource(context, input);
  }

  /** Read one production original; null means an unrecognized request, not a successful missing part. */
  export function original(
    context: IAutoMovieHumanBodySources.IOriginal,
    name: string,
  ): IAutoMovieResult<IAutoMovieHumanSourceDefinition | null, IAutoMovieGeometryError, null> {
    return humanBodyPreparationOriginal(context, name);
  }

  /** Loft exactly the requested original once; failures keep their actual diagnostics, without a fallback or unrelated generation. */
  export function loft(
    context: IAutoMovieHumanBodySources.IOriginal,
    name: string,
  ): IAutoMovieResult<IAutoMovieHumanSourceRealization | null, IAutoMovieGeometryError, null> {
    return humanBodyPreparationLoft(context, name);
  }

  /** Resolve the same trunk input identities once at the canonical preparation boundary, in calibration mm. */
  export function trunkInputs(
    params: IAutoMovieHumanParameters,
    inputs: IAutoMovieHumanBodyLaw.ILimbInputs["legs"],
  ): IAutoMovieHumanTrunkInputs {
    return humanBodyPreparationTrunkInputs(params, inputs);
  }
}
