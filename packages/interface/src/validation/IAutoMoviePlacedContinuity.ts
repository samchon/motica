import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMoviePlacedContinuityCustodyProps } from "./IAutoMoviePlacedContinuityCustodyProps";
import type { IAutoMoviePlacedContinuityResultChecked } from "./IAutoMoviePlacedContinuityResultChecked";
import type { IAutoMoviePlacedContinuityResultExcluded } from "./IAutoMoviePlacedContinuityResultExcluded";
import type { IAutoMoviePlacedContinuityResultUnsupported } from "./IAutoMoviePlacedContinuityResultUnsupported";
import type { IAutoMoviePlacedContinuityStepProps } from "./IAutoMoviePlacedContinuityStepProps";
import type { IAutoMoviePlacedContinuityTransformObservationMissing } from "./IAutoMoviePlacedContinuityTransformObservationMissing";
import type { IAutoMoviePlacedContinuityTransformObservationPresent } from "./IAutoMoviePlacedContinuityTransformObservationPresent";
import type { IAutoMoviePlacedContinuityTransformProps } from "./IAutoMoviePlacedContinuityTransformProps";

/**
 * Engine input and result for one declared placed transform, continuity edge or
 * custody requirement.
 */
export namespace IAutoMoviePlacedContinuity {
  /**
   * The producer's actual placed transform at one canonical presentation
   * instant.
   */
  export interface IEndpoint {
    /** Canonical film presentation seconds, finite and nonnegative. */
    readonly seconds: number;

    /**
     * Actual world TRS before any inspection sanitizes it. World translation is
     * in metres.
     */
    readonly transform: IAutoMovieTransform;
  }

  /** One declared observation or requirement at the caller's evidence path. */
  export type IProps =
    | IAutoMoviePlacedContinuityTransformProps
    | IAutoMoviePlacedContinuityStepProps
    | IAutoMoviePlacedContinuityCustodyProps;

  /** The caller's evidence path, shared by every requirement kind. */
  export interface IPropsBase {
    /** The caller's evidence path. */
    readonly path: string;
  }

  /** Whether the required transform record was found, selected by `kind`. */
  export type ITransformObservation =
    | IAutoMoviePlacedContinuityTransformObservationPresent
    | IAutoMoviePlacedContinuityTransformObservationMissing;

  /**
   * Located failures and any measured continuous edge values, or explicit
   * coverage.
   */
  export type IResult = IAutoMovieResult<
    IAutoMoviePlacedContinuityResultChecked | IAutoMoviePlacedContinuityResultExcluded,
    IAutoMovieConstraintError,
    IAutoMoviePlacedContinuityResultUnsupported
  >;
}
