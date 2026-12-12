import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import { refuseBuildingInput } from "./refuseBuildingInput";

/**
 * Admit a local anchor path segment against all earlier names at its level.
 */
export function admitBuildingId(
  id: string,
  names: Set<string>,
  path: string,
): IAutoMovieResult<null, IAutoMovieArchetypeError> {
  if (id.trim().length === 0 || id.includes("/") || id === "." || id === "..")
    return refuseBuildingInput(path, id, `${path} has invalid path segment "${id}"`, "Use a single nonblank local name.");
  if (names.has(id))
    return refuseBuildingInput(path, id, `${path} repeats name "${id}"`, "Choose a unique local name.");
  names.add(id);
  return { success: true, value: null };
}
