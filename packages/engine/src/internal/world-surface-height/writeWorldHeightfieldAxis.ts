import type { IAutoMovieConstraintError } from "@automovie/interface";

import { worldHeightfieldFinding } from "./worldHeightfieldFinding";

/** Write a strictly increasing representable world axis before sampling. */
export function writeWorldHeightfieldAxis(
  coordinates: number[],
  origin: number,
  spacing: number,
  axis: "x" | "z",
  id: string,
): IAutoMovieConstraintError | undefined {
  for (let index: number = 0; index < coordinates.length; ++index) {
    const point: number = origin + index * spacing;
    if (
      Math.abs(point) >= Infinity ||
      (index > 0 && point <= coordinates[index - 1]!)
    )
      return worldHeightfieldFinding(
        index === 0 ? `$input.origin.${axis}` : `$input.spacing.${axis}`,
        { index, coordinate: point, origin, spacing },
        "A representable coordinate after the preceding lattice point",
        `World heightfield "${id}" requires an origin and positive representable spacing.`,
        "Recenter the world origin or increase the lattice spacing.",
      );
    coordinates[index] = point;
  }
  return undefined;
}
