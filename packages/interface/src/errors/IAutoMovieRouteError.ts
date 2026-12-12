import type { IAutoMovieBuiltRouteCramped } from "./IAutoMovieBuiltRouteCramped";
import type { IAutoMovieBuiltRouteLowHeadroom } from "./IAutoMovieBuiltRouteLowHeadroom";
import type { IAutoMovieBuiltRouteOffFloor } from "./IAutoMovieBuiltRouteOffFloor";
import type { IAutoMovieBuiltRouteUnavailableEndpoint } from "./IAutoMovieBuiltRouteUnavailableEndpoint";
import type { IAutoMovieBuiltRouteUnreachable } from "./IAutoMovieBuiltRouteUnreachable";
import type { IAutoMovieNavigationRouteOffFloor } from "./IAutoMovieNavigationRouteOffFloor";
import type { IAutoMovieNavigationRouteUnreachable } from "./IAutoMovieNavigationRouteUnreachable";
import type { IAutoMovieNavigationWalkCrossingError } from "./IAutoMovieNavigationWalkCrossingError";
import type { IAutoMovieNavigationWalkStationaryError } from "./IAutoMovieNavigationWalkStationaryError";

/** A finding that prevents the requested route or traversal. */
export type IAutoMovieRouteError =
  | IAutoMovieBuiltRouteCramped
  | IAutoMovieBuiltRouteLowHeadroom
  | IAutoMovieBuiltRouteOffFloor
  | IAutoMovieBuiltRouteUnreachable
  | IAutoMovieBuiltRouteUnavailableEndpoint
  | IAutoMovieNavigationRouteOffFloor
  | IAutoMovieNavigationRouteUnreachable
  | IAutoMovieNavigationWalkCrossingError
  | IAutoMovieNavigationWalkStationaryError;
