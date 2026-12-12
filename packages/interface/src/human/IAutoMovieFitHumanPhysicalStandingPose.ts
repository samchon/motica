import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMoviePhysicalProfile } from "../physics/IAutoMoviePhysicalProfile";
import type { IAutoMovieGeometryError } from "../errors/IAutoMovieGeometryError";
import type { IAutoMoviePhysicalSimulationError } from "../errors/IAutoMoviePhysicalSimulationError";

/** Transfer a supported authored Human pose to native motor coordinates. */
export namespace IAutoMovieFitHumanPhysicalStandingPose {
  /**
   * One articulated standing pose whose soles bear on a horizontal ground plane
   * as the motion foot model reads them; the transfer plants the collider soles
   * on it and opens an arm resting on the body clear of the rigid colliders.
   */
  export interface IInput {
    /** Canonical Human profile supplying the actual foot and toe colliders. */
    profile: IAutoMoviePhysicalProfile;

    /** Complete authored rigid segment transforms in world metres. */
    targets: Readonly<Record<string, IAutoMovieRigidTransform>>;

    /** Source ground elevation in world metres. */
    floor: number;

    /** Positive metre bound for the fit residual and standing contact. */
    tolerance: number;

    /** Positive articulation budget, at most 64 updates. */
    iterations: number;
  }

  /** Fitted motor targets, or errors and the measured residual when available. */
  export type IResult = IAutoMovieResult<IValue, IError>;

  /** Measured standing fit and any accepted motor targets. */
  export interface IValue {
    /** Accepted rigid transforms in world metres, or null when none were admitted. */
    targets: Record<string, IAutoMovieRigidTransform> | null;
    /** Measured fit residual in metres, or null when no measurement was made. */
    residual: number | null;
  }

  /** The condition that refused the transfer. */
  export type Refusal =
    | "input"
    | "support-geometry"
    | "support-plane"
    | "anchor"
    | "fit"
    | "joint-limit"
    | "balance";

  /** Failed standing condition and the input that led to it. */
  export interface IStandingError extends IAutoMovieGeometryError {
    readonly reason: Refusal;
  }

  /** The standing check or its underlying physical articulation solve finding. */
  export type IError = IStandingError | IAutoMoviePhysicalSimulationError;
}
