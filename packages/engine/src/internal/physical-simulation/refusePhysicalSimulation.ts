import type {
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
} from "@automovie/interface";

/** Preserve the failed premise and what the author can change. */
export function refusePhysicalSimulation(
  finding: Omit<IAutoMoviePhysicalSimulationError, "domain" | "severity">,
): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalSimulationError> {
  return {
    success: false,
    value: null,
    errors: [{ domain: "physical-simulation", severity: "error", ...finding }],
  };
}
