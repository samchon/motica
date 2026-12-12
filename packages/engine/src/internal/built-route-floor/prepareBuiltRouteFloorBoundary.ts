import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieEngineSpace } from "../../space/AutoMovieEngineSpace";
import type { IBuiltRouteFloorBoundary } from "./IBuiltRouteFloorBoundary";
import type { IBuiltRouteFloorCut } from "./IBuiltRouteFloorCut";
import type { IBuiltRouteFloorProps } from "./IBuiltRouteFloorProps";
import { wound } from "./wound";

/** Prepare the outer ring and cuts shared by floor membership and clearance. */
export function prepareBuiltRouteFloorBoundary(
  props: Pick<IBuiltRouteFloorProps, "surface" | "flights" | "obstacles">,
): IBuiltRouteFloorBoundary {
  const outer: IAutoMovieVector3[] = wound(props.surface.polygon, true);
  const rimmed: IAutoMovieVector3[][] = [
    ...(props.surface.holes ?? []),
    ...props.flights,
  ].map((ring: readonly IAutoMovieVector3[]): IAutoMovieVector3[] => wound(ring, false));
  const cuts: IAutoMovieVector3[][] = [
    ...rimmed,
    ...props.obstacles.map(
      (ring: readonly IAutoMovieVector3[]): IAutoMovieVector3[] => wound(ring, false),
    ),
  ];
  return {
    rings: [outer, ...cuts],
    placeOuter: AutoMovieEngineSpace.prepareFootprintRingPlacement(
      AutoMovieEngineSpace.footprintRing(outer),
    ),
    cuts: cuts.map(
      (ring: IAutoMovieVector3[], index: number): IBuiltRouteFloorCut => ({
        place: AutoMovieEngineSpace.prepareFootprintRingPlacement(
          AutoMovieEngineSpace.footprintRing(ring),
        ),
        rimmed: index < rimmed.length,
      }),
    ),
  };
}
