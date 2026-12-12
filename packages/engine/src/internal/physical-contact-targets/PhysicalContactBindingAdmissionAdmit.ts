import type {
  IAutoMoviePhysicalContactBinding,
  IAutoMoviePhysicalPointBound,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
} from "@automovie/interface";

export type PhysicalContactBindingAdmissionAdmit = (
  bindings: IAutoMoviePhysicalContactBinding[] | undefined,
  pointBounds?: IAutoMoviePhysicalPointBound[],
) => IAutoMovieResult<null, IAutoMoviePhysicalSimulationError>;
