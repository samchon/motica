import type {
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
} from "@automovie/interface";

/** Admission operations have no output of their own. */
export const PHYSICAL_SIMULATION_ADMITTED: IAutoMovieResult.ISuccess<
  null,
  IAutoMoviePhysicalSimulationError
> = Object.freeze({ success: true, value: null });
