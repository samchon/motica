import type { IAutoMovieAnalysisLuminaire } from "./IAutoMovieAnalysisLuminaire";
import type { IAutoMovieAnalysisSolid } from "./IAutoMovieAnalysisSolid";
import type { IAutoMovieAnalysisTarget } from "./IAutoMovieAnalysisTarget";
import type { IAutoMovieAnalysisWorkplane } from "./IAutoMovieAnalysisWorkplane";
import type { IAutoMovieEnvironmentContext } from "./IAutoMovieEnvironmentContext";

/**
 * Everything one daylight or artificial-light study is configured with.
 *
 * `AutoMovieEngineAnalysis.daylight` throws on a blank id, subject, revision or
 * sky name, an invalid environment context, an undeclared instant, a malformed
 * workplane, luminaire or shading solid, a sky sample count that is not a
 * positive safe integer, or a malformed target. A null instant makes an
 * `artificial-light` run, otherwise `daylight`. The settings digest covers the
 * context, the resolved instant and every other field except `id`, `subject`
 * and `inputRevision`.
 */
export interface IAutoMovieDaylightRequest {
  /** Stable run identity; non-blank. */
  id: string;

  /** Logical space or surface being studied; non-blank. */
  subject: string;

  /** Design revision being read; non-blank. */
  inputRevision: string;

  /** Read-only external world, validated in full on every study. */
  context: IAutoMovieEnvironmentContext;

  /**
   * Id of the context instant to study, or `null` for an artificial-light-only
   * study.
   */
  instant: string | null;

  /** Measurement grid. */
  workplane: IAutoMovieAnalysisWorkplane;

  /** Building-owned convex shading solids; ids unique within this list. */
  shades: readonly IAutoMovieAnalysisSolid[];

  /** Artificial sources contributing to the same plane; ids unique. */
  luminaires: readonly IAutoMovieAnalysisLuminaire[];

  /**
   * Sky luminance distribution requested. Only `isotropic` is implemented; any
   * other non-blank name yields an `unsupported` run.
   */
  sky: string;

  /**
   * Sky-vault sample count per measurement point; a positive safe integer.
   *
   * @type int64
   * @minimum 1
   * @maximum 9007199254740991
   */
  diffuseSamples: number;

  /** Targets the production declares for this study. */
  targets: readonly IAutoMovieAnalysisTarget[];
}
