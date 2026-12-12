import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** A planned route and the progress available to preview. */
export type IAutoMovieRouteAttempt<Route> =
  | IAutoMovieRouteAttempt.IComplete<Route>
  | IAutoMovieRouteAttempt.IFallback<Route>;

/** Traversable routes and requests without sampled progress. */
export namespace IAutoMovieRouteAttempt {
  /** A complete route to the requested destination. */
  export interface IComplete<Route> {
    /** The route reaches the destination. */
    readonly type: "complete";
    /** The planner's ordinary route, including travel metadata. */
    readonly route: Route;
  }

  /** A traversable prefix to a reachable endpoint. */
  export interface IPartial<Route> {
    /** The route stops before reaching the destination. */
    readonly type: "partial";
    /** The planner's ordinary route, including travel metadata. */
    readonly route: Route;
  }

  /** A placed origin without a traversable route. */
  export interface IUnavailable {
    /** Preview has no traversable route. */
    readonly type: "unavailable";
    /** The admitted origin in world metres. */
    readonly origin: IAutoMovieVector3;
  }

  /** Preview progress, or null when no placement was admitted. */
  export type IFallback<Route> = IPartial<Route> | IUnavailable | null;
}
