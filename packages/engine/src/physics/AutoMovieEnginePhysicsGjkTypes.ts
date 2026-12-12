import type {
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

/** Support and signed-distance contracts for the convex GJK queries. */
export namespace AutoMovieEnginePhysicsGjkTypes {
  /** World support point in the given direction. */
  export type Support = (direction: IAutoMovieVector3) => IAutoMovieVector3;

  /** Convex hull of the supplied points widened by a closed ball. */
  export interface ISolid {
    /**
     * Ordered, nonempty core vertices in one query frame, metres.
     *
     * @minItems 1
     */
    points: readonly IAutoMovieVector3[];

    /**
     * Nonnegative widening radius, metres.
     *
     * @minimum 0
     */
    radius: number;
  }

  /**
   * A solid whose radius and core one `IAdmittedQueries.admit` accepted. It
   * borrows the core array, which must stay unchanged while it is queried.
   */
  export interface IAdmittedSolid {
    /** Admitted core vertices, metres. */
    readonly points: readonly IAutoMovieVector3[];

    /** Admitted widening radius, metres. */
    readonly radius: number;
  }

  /** Signed-distance queries over solids admitted once. */
  export interface IAdmittedQueries {
    /**
     * Admit a solid once.
     *
     * @returns The admitted solid, or `undefined` for an empty core or a
     *   negative radius.
     */
    admit(solid: ISolid): IAdmittedSolid | undefined;

    /**
     * Bound the signed distance of two admitted solids with an optional
     * B-to-A seed direction. A refused admission yields
     * `{ lower: -Infinity, upper: Infinity }`.
     */
    query(
      a: IAdmittedSolid | undefined,
      b: IAdmittedSolid | undefined,
      axis?: IAutoMovieVector3,
    ): IBound;
  }

  /** Enclosure of the signed distance, positive outside and negative inside. */
  export interface IBound {
    /** Proved lower endpoint, metres, or negative infinity. */
    readonly lower: number;

    /** Proved upper endpoint, metres, or positive infinity. */
    readonly upper: number;

    /**
     * Direction of the support plane that proved the positive lower endpoint.
     * It has arbitrary positive scale and belongs to this result. Reuse it
     * explicitly for the same ordered pair in the same frame.
     */
    readonly axis?: IAutoMovieVector3;
  }

  /** Read a prepared shape pair at two parent poses in the same query frame. */
  export type PlacedPairBounds = (
    a: IAutoMovieRigidTransform,
    b: IAutoMovieRigidTransform,
    axis?: IAutoMovieVector3,
  ) => IBound;
}
