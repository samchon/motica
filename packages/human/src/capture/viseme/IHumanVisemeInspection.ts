import type {
  AutoMovieViseme,
  IAutoMovieInspectionDiagnostics,
} from "@automovie/interface";

/** Measurements on a separate instance of the subject's prepared skin. */
export interface IHumanVisemeInspection {
  measure(viseme: AutoMovieViseme): IAutoMovieInspectionDiagnostics.IFinding[];
  dispose(): void;
}
