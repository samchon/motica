import type { IAutoMovieGeometryError } from "@automovie/interface";

import type { AutoMovieEngineSolidTraceSolve } from "../../geometry/AutoMovieEngineSolidTraceSolve";

/**
 * Retain one rejected host trial and return the guard's unchanged null.
 */
export function rejectSolidTraceTrial(
  state: AutoMovieEngineSolidTraceSolve.IObservation | undefined,
  reason: AutoMovieEngineSolidTraceSolve.Reason,
  chart: readonly number[],
  face: number,
  errors?: readonly IAutoMovieGeometryError[],
): null {
  if (state !== undefined)
    state.trial = { reason, chart: [...chart], face, ...(errors === undefined ? {} : { errors }) };
  return null;
}
