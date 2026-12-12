import type { IAutoMovieError } from "../errors/IAutoMovieError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";
import type { IAutoMovieEnvironmentContribution } from "./IAutoMovieEnvironmentContribution";

/** The inputs and outcome of placing a module instance. */
export namespace IAutoMovieEnvironmentModule {
  /** The occurrence contribution, including independently usable records on failure. */
  export type IResult = IAutoMovieResult<
    IAutoMovieEnvironmentContribution,
    IAutoMovieError,
    IAutoMovieEnvironmentContribution | null
  >;

  /** The assigned instance identity, placement and dependency access. */
  export interface IContext {
    /** Stable occurrence namespace, including the environment id. */
    readonly id: string;

    /**
     * Seed for this occurrence, an integer derived from the recipe seed and
     * this occurrence's id, or undefined for the producer's unseeded defaults.
     */
    readonly seed: number | undefined;

    /** Instance frame in world metres with unit scale. */
    readonly frame: IAutoMovieTransform;

    /**
     * Look up another item's world-space origin or an anchor it exports during
     * construction.
     *
     * @param id Environment-relative item key or `item/anchor` path.
     * @returns The named rigid frame in world metres, including an available
     *   anchor on a partially constructed dependency. A missing name,
     *   malformed reference or dependency cycle produces a located finding
     *   and a null value. If the dependency failed to construct the anchor,
     *   the result carries the dependency's findings.
     */
    anchor(id: string): IAutoMovieResult<IAutoMovieTransform, IAutoMovieError, null>;
  }
}
