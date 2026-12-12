import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieAirborneIntegrationContext } from "./IAutoMovieAirborneIntegrationContext";
import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** Integration stopped before it could admit the next interval. */
export interface IAutoMovieTrajectoryIntegrationError
  extends IAutoMovieErrorBase<"trajectory-integration", "step-resolution" | "attempt-limit"> {
  /** Last admitted second. */
  readonly time: number;
  /** Step proposed for the next interval, in seconds. */
  readonly step: number;
  /** Complete step attempts counted before stopping. */
  readonly attempts: number;
  /** Last rejection since the previous accepted interval. */
  readonly rejection?: IAutoMovieTrajectoryIntegrationError.IRejection;
  /** Momentum and attitude snapshots attached by airborne integration. */
  readonly airborne?: IAutoMovieAirborneIntegrationContext;
}

export namespace IAutoMovieTrajectoryIntegrationError {
  /** The estimates and physical observations that refused an adaptive step. */
  export interface IRejection {
    readonly step: number;
    readonly rms: number;
    readonly physical?: number | undefined;
    readonly kind: "rms" | "numeric-dense" | "physical";
    readonly start?: IEndpoint | undefined;
    readonly end?: IEndpoint | undefined;
    readonly probe?: IProbe | undefined;
  }

  /** Angular state and rate supplied to the model at a rejected endpoint. */
  export interface IEndpoint {
    readonly q: IAutoMovieQuaternion;
    readonly w: IAutoMovieVector3;
  }

  /** Dense state and normalized defect at the first refused physical probe. */
  export interface IProbe extends IEndpoint {
    readonly time: number;
    readonly error: number;
  }
}
