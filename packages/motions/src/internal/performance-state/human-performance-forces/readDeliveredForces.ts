import type {
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSustainedForce,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../IHumanPerformanceState";
import { exerted } from "./exerted";

/** Record only the settled state's findings and deliver its admitted forces. */
export function readDeliveredForces(
  input: IAutoMovieMotionHumanPerformance.IInput,
  state: IHumanPerformanceState,
): IAutoMovieMotionHumanSustainedForce[] {
  const result: ReturnType<typeof exerted> = exerted(input, state);
  state.diagnostics?.push(...(result.warnings ?? []));
  if (!result.success) state.diagnostics?.push(...result.errors);
  return result.value;
}
