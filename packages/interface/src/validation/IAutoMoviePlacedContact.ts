import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMoviePlacedContactCheckedGripResult } from "./IAutoMoviePlacedContactCheckedGripResult";
import type { IAutoMoviePlacedContactCheckedSupportResult } from "./IAutoMoviePlacedContactCheckedSupportResult";
import type { IAutoMoviePlacedContactGripProps } from "./IAutoMoviePlacedContactGripProps";
import type { IAutoMoviePlacedContactInvalidResult } from "./IAutoMoviePlacedContactInvalidResult";
import type { IAutoMoviePlacedContactSupportProps } from "./IAutoMoviePlacedContactSupportProps";
import type { IAutoMoviePlacedContactUnsupportedResult } from "./IAutoMoviePlacedContactUnsupportedResult";

/**
 * Measurements of an evaluated contact against its declared owner at one film
 * instant.
 */
export namespace IAutoMoviePlacedContact {
  /** The placed point and the support-relative target for a declared contact. */
  export interface ISupportSample {
    /**
     * Actual placed point at the active sole socket or other declared contact,
     * in world metres.
     */
    readonly point: IAutoMovieVector3;

    /**
     * Rigid support frame at this instant. Its positive Y axis points away from
     * the support surface.
     */
    readonly frame: IAutoMovieRigidTransform;

    /**
     * Expected point in support-local metres, supplied by the owner of the
     * active contact phase.
     */
    readonly anchor: IAutoMovieVector3;
  }

  /** Placed hand and prop frames and the expected relative grip. */
  export interface IGripSample {
    /** Actual placed grip socket in world metres and orientation. */
    readonly hand: IAutoMovieRigidTransform;

    /** Actual placed prop in world metres and orientation. */
    readonly prop: IAutoMovieRigidTransform;

    /**
     * Expected prop frame relative to the hand, including any authored in-hand
     * motion at this instant.
     */
    readonly expected: IAutoMovieRigidTransform;
  }

  /**
   * One active check and its declared limits, with absent observations left
   * uncovered.
   */
  export type IProps =
    | IAutoMoviePlacedContactSupportProps
    | IAutoMoviePlacedContactGripProps;

  /** The checked contact's path, shared by both check kinds. */
  export interface IPropsBase {
    /** Path of the checked contact. */
    readonly path: string;
  }

  /** Measured contact values and findings or coverage for unavailable evidence. */
  export type IResult = IAutoMovieResult<
    IAutoMoviePlacedContactCheckedSupportResult | IAutoMoviePlacedContactCheckedGripResult,
    IAutoMovieConstraintError,
    IAutoMoviePlacedContactInvalidResult | IAutoMoviePlacedContactUnsupportedResult
  >;
}
