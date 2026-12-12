import type { IAutoMovieBuiltEnvironment } from "../architecture/IAutoMovieBuiltEnvironment";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieGeometryError } from "../errors/IAutoMovieGeometryError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieSubjectContribution } from "../production/IAutoMovieSubjectContribution";
import type { IAutoMovieServiceNetwork } from "./IAutoMovieServiceNetwork";

/**
 * Service graph, served building and polygon resolution for generated run
 * geometry.
 */
export namespace IAutoMovieLowerServiceNetwork {
  /** The staged runs, or null when the service network cannot be staged. */
  export type IResult = IAutoMovieResult<
    IAutoMovieSubjectContribution,
    IAutoMovieConstraintError | IAutoMovieGeometryError,
    null
  >;

  /**
   * Service graph, served building and polygon resolution for generated run
   * geometry.
   *
   * A run is authored as a centre line and a radius, which is the description a
   * clash and a sleeve are measured against; drawing it is the deterministic
   * derivation of that description and nothing more. Sweeping a regular polygon
   * section along the authored line with `meshSweep`, one
   * smooth-shaded ring per route point and both ends capped, is therefore the
   * whole of it: no fitting library, no elbow catalogue, no per-discipline
   * appearance. A production that wants a modelled valve body authors that prop
   * and places it on the node, exactly as it would author any other asset.
   *
   * The geometry is baked in world coordinates, matching how a connector's
   * route and a support surface are already authored, so the staged piece
   * carries no rotation and no scale of its own and a run cannot drift from the
   * line the validator measured.
   *
   * Refuses to draw an invalid network. Lowering a graph with a dangling port,
   * a clash or a route that cannot be swept would put a picture of a working
   * installation in front of the reason it does not work, which this record exists to
   * prevent. No current production consumer calls this lowering; service render
   * tests exercise the emitted contribution. Sides are unbounded apart from
   * integer admission, so caller-selected resolution controls allocation size.
   */
  export interface IProps {
    /**
     * Borrowed service graph validated with validateServiceNetwork and
     * validateWetZones before any run geometry is emitted.
     */
    network: IAutoMovieServiceNetwork;

    /**
     * Borrowed served building used by both validation gates; its id must match
     * network.environment.
     */
    environment: IAutoMovieBuiltEnvironment;

    /**
     * Regular polygon vertex count per ring, a safe integer of at least 3.
     * Omit it to use 8 vertices.
     *
     * @minimum 3
     * @type int64
     * @maximum 9007199254740991
     */
    sides?: number | undefined;
  }
}
