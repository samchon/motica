import type {
  IAutoMovieArchetypeError,
  IAutoMovieErrorFeasible,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/** Refuse an authored building value while preserving its plan path. */
export function refuseBuildingInput(
  path: string,
  value: unknown,
  reason: string,
  fix: string,
  feasible: IAutoMovieErrorFeasible | null = null,
): IAutoMovieResult.IFailure<null, IAutoMovieArchetypeError> {
  return refuseArchetypeOperation({ kind: "parameter", archetype: "building", axis: path, value, reason, fix, feasible });
}
