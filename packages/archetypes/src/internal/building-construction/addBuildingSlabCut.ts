import type { IAutoMovieProfilePoint } from "@automovie/interface";

import type { IAutoMovieArchetypeEnvironmentBuildingPoint } from "../../environments/IAutoMovieArchetypeEnvironmentBuildingPoint";
import type { IBuildingPlansRegion } from "./IBuildingPlansRegion";
import { draftBuildingRegion } from "./draftBuildingRegion";

/**
 * Re-admit a slab with a new, strictly contained void along with its prior
 * holes.
 */
export function addBuildingSlabCut(
  region: IBuildingPlansRegion,
  cut: readonly IAutoMovieArchetypeEnvironmentBuildingPoint[],
  path: string,
): ReturnType<typeof draftBuildingRegion> {
  /**
   * Convert one stored canonical ring back to the compact plan input.
   */
  function ring(
    points: readonly IAutoMovieProfilePoint[],
  ): IAutoMovieArchetypeEnvironmentBuildingPoint[] {
    return points.map(
      ({ x, y }): IAutoMovieArchetypeEnvironmentBuildingPoint => ({
        x,
        z: y,
      }),
    );
  }
  return draftBuildingRegion(
    {
      type: "polygon",
      value: {
        vertices: ring(region.rings[0]!),
        holes: [...region.rings.slice(1).map(ring), cut],
      },
    },
    path,
  );
}
