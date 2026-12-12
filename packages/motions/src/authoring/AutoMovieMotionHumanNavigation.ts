import type { AutoMovieEngineNavigationMesh } from "@automovie/engine";
import type { IAutoMovieConstraintError, IAutoMovieResult, IAutoMovieRouteAttempt, IAutoMovieRouteError, IAutoMovieVector3 } from "@automovie/interface";

import { readHumanWalkPath } from "../internal/floor-navigation/readHumanWalkPath";

/** Prepare routes for human locomotion on a navigation mesh. */
export namespace AutoMovieMotionHumanNavigation {
  /** A walking route request on a prepared horizontal mesh. */
  export interface IWalkPath {
    /** Authored walkable floor geometry or the prepared query for it. */
    mesh: AutoMovieEngineNavigationMesh.IProps | Pick<AutoMovieEngineNavigationMesh.IPrepared, "route">;

    /** The standing entry's floor point on the mesh, in world metres. */
    from: IAutoMovieVector3;

    /** The destination floor point on the mesh, in world metres. */
    to: IAutoMovieVector3;
  }

  /** A continuous walking route that begins at a known floor point. */
  export interface IPath {
    origin: IAutoMovieVector3;
    waypoints: readonly IAutoMovieVector3[];
  }

  /** The requested walk or the failure's real retained attempt. */
  export type IWalkPathResult = IAutoMovieResult<
    IAutoMovieRouteAttempt.IComplete<IPath>,
    PathError,
    IAutoMovieRouteAttempt.IFallback<IPath>
  >;

  /** An authored floor constraint or route that refused the requested walk. */
  export type PathError = IAutoMovieConstraintError | IAutoMovieRouteError;

  /**
   * Read a continuous walking route after the standing entry.
   *
   * The mesh's corridor query uses Recast/Detour `9f4ce64458df`,
   * `DetourNavMeshQuery.cpp`. Author crossings separately.
   *
   * @param props The mesh and the endpoints in world metres.
   * @returns The route or its real walking prefix and located findings.
   */
  export function walkPath(
    props: IWalkPath,
  ): IWalkPathResult {
    return readHumanWalkPath(props);
  }
}
