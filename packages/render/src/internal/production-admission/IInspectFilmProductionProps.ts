import type {
  IAutoMovieInspectionDiagnostics,
  IAutoMoviePreparePhysicalGeometry,
} from "@automovie/interface";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { IAutoMovieRenderFilmProduction } from "../../film/IAutoMovieRenderFilmProduction";
import type { projectMotionDiagnostics } from "./projectMotionDiagnostics";

/**
 * Film identity, production inspection sources, prepared geometry queries, the
 * run's verdict reader and the one settled draw sample.
 */
export interface IInspectFilmProductionProps {
  /** The film's name, the scope of its automatic collision layer. */
  name: string;

  /** The production whose inspection sources are read. */
  production: IAutoMovieRenderFilmProduction<unknown>;

  /** The prepared contact query. */
  geometry: Pick<IAutoMoviePreparePhysicalGeometry.IQueries, "contact">;

  /**
   * Output frame rate, which locates the preceding output instant; motion
   * between frames is not examined without it.
   */
  fps?: number;

  /** The run's verdict reader; asked only in a capture or delivery sample. */
  verdicts?: () => IAutoMovieRenderFilmProduction.IVerdicts;

  /** Located preparation findings sampled during interactive review. */
  previewMotion?: ReturnType<typeof projectMotionDiagnostics>;

  /** Located motion diagnostics from the capture or delivery verdicts. */
  motionDiagnostics?: ReturnType<typeof projectMotionDiagnostics>;

  /** Admission findings from the independently supplied film cut. */
  playbackDiagnostics?: Pick<IAutoMovieInspectionDiagnostics, "findings" | "coverage">;

  /** The one settled draw sample. */
  sample: IAutoMovieRenderDrawScene.IPlacedSample;
}
