import type {
  IAutoMovieConstraintViolation,
  IAutoMovieInspectionDiagnostics,
} from "@automovie/interface";

/**
 * Measured, with its violations and witness.
 */
export interface ICheckedPlacedObligation {
  readonly success: true;
  readonly violations: readonly IAutoMovieConstraintViolation[];
  readonly witness: IAutoMovieInspectionDiagnostics.IWitness;
}
