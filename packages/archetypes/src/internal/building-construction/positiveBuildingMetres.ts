import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import { refuseBuildingInput } from "./refuseBuildingInput";

/**
 * Admit a strictly positive metre dimension and retain its value.
 */
export function positiveBuildingMetres(value: number, path: string): IAutoMovieResult<number, IAutoMovieArchetypeError, null> {
  if (value <= 0)
    return refuseBuildingInput(
      path,
      value,
      `${path} must be positive`,
      "Give the dimension in positive metres.",
    );
  return { success: true, value };
}
