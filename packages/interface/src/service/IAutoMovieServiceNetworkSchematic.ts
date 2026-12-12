import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieServiceNetwork } from "./IAutoMovieServiceNetwork";
import type { IAutoMovieServiceSchematic } from "./IAutoMovieServiceSchematic";

/**
 * System selection for a world-XZ plan report with unprojected run lengths and
 * declared loads.
 */
export namespace IAutoMovieServiceNetworkSchematic {
  /**
   * System selection for a world-XZ plan report with unprojected run lengths
   * and declared loads.
   *
   * Lengths are measured on the authored 3D centre line and only the drawing is
   * flattened, so a riser does not silently become a point of zero pipe. Demand
   * is the system's own declared load, read in the direction the system flows
   * by {@link serviceSystemLoad}. An unknown system gives a constraint finding
   * and null. For a selected system, a missing endpoint owner remains the
   * authored port id.
   */
  export interface IProps {
    /**
     * Borrowed admitted service graph; the producer creates new mutable report
     * rows and XZ point records.
     */
    network: IAutoMovieServiceNetwork;

    /** Exact system id. */
    system: string;
  }

  /** The selected system's plan report, or null for an unknown system. */
  export type IResult = IAutoMovieResult<
    IAutoMovieServiceSchematic,
    IAutoMovieConstraintError,
    null
  >;
}
