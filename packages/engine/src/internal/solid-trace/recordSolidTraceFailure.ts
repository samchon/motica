import type { AutoMovieEngineSolidTraceSolve } from "../../geometry/AutoMovieEngineSolidTraceSolve";
import { copySolidSurfaceJet } from "./copySolidSurfaceJet";

/**
 * Detach the current failure into the observation and return the guard's null.
 *
 * Every vector is copied, so a later reverse continuation cannot change the
 * record.
 */
export function recordSolidTraceFailure(
  state: AutoMovieEngineSolidTraceSolve.IObservation | undefined,
  reason: AutoMovieEngineSolidTraceSolve.Reason,
  chart: readonly number[],
  face: number,
  data: Partial<AutoMovieEngineSolidTraceSolve.IData>
    & Pick<AutoMovieEngineSolidTraceSolve.IRejected, "errors"> = {},
): null {
  if (state !== undefined) {
    const info: Partial<AutoMovieEngineSolidTraceSolve.IData> = {
      ...state.meeting,
      ...data,
    };
    state.failure = {
      reason,
      chart: [...chart],
      face,
      ...(data.errors === undefined ? {} : { errors: data.errors }),
      gap: info.gap ?? null,
      residual:
        info.residual === undefined || info.residual === null
          ? null
          : [...info.residual],
      jacobian:
        info.jacobian === undefined || info.jacobian === null
          ? null
          : info.jacobian.map((row: readonly number[]): number[] => [...row]),
      part: copySolidSurfaceJet(info.part ?? null),
      host: copySolidSurfaceJet(info.host ?? null),
      budget: info.budget ?? null,
      lastRejectedTrial:
        state.trial === null
          ? null
          : { ...state.trial, chart: [...state.trial.chart] },
    };
  }
  return null;
}
