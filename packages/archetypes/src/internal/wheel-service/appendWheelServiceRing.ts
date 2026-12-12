import type { IAutoMovieProfilePoint, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";

/**
 * Extrude a convex annular cross-section as closed angular cells about +X.
 *
 * Each profile point is (radius, axial position). Adjacent sectors use the
 * exact same cut plane. They share the boundary while preserving the bore in
 * the collision compound as well as in the visible form.
 */
export function appendWheelServiceRing<Id extends string>(
  builder: AutoMovieArchetypeBuilder<Id, "mass">,
  prefix: string,
  profile: readonly IAutoMovieProfilePoint[],
  centre: number,
  sides: number,
  finish: AutoMovieArchetypeBuilder.IOptions,
): void {
  const cuts: IAutoMovieVector3[][] = Array.from({ length: sides }, (_: unknown, index: number): IAutoMovieVector3[] => {
    const angle: number = (2 * Math.PI * index) / sides;
    const radialY: number = Math.cos(angle);
    const radialZ: number = Math.sin(angle);
    return profile.map(({ x: radius, y: axial }): IAutoMovieVector3 => ({
      x: axial,
      y: centre + radius * radialY,
      z: radius * radialZ,
    }));
  });
  for (let index: number = 0; index < sides; ++index)
    builder.convex(`${prefix}-${index}`, [...cuts[index]!, ...cuts[(index + 1) % sides]!], undefined, finish);
}
