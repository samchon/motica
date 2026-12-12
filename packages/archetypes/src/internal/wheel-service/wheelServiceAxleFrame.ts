import type { IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";

/** Orient mating frames along the shared exterior axle axis, model +X. */
export function wheelServiceAxleFrame(axial: number, centre: number): IAutoMovieTransform {
  return AutoMovieArchetypeFrame.facing(
    { x: axial, y: centre, z: 0 },
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
  );
}
