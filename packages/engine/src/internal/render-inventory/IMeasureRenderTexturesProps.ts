import type {
  IAutoMovieMaterial,
  IAutoMovieMeasureRenderSimulation,
  IAutoMovieModel,
  IAutoMovieRenderAnalysisGap,
  IAutoMovieRenderSubject,
  IAutoMovieResolveShadowProfile,
} from "@automovie/interface";

/**
 * The subject, the earlier phases' tables and the shared row sinks.
 */
export interface IMeasureRenderTexturesProps {
/**
 * The measured subject; only read.
 */
  subject: IAutoMovieRenderSubject;

/**
 * Lights admitted by the effective shadow policy.
 */
  casters: IAutoMovieResolveShadowProfile.ICaster[];

/**
 * The subject's models by id.
 */
  byId: ReadonlyMap<string, IAutoMovieModel>;

/**
 * Ids of the models the population phase drew.
 */
  drawnModels: ReadonlySet<string>;

/**
 * Materials cited so far by id; this phase adds the drawn parts' own and
 * reads the completed table.
 */
  materials: Map<string, IAutoMovieMaterial>;

/**
 * Materials the renderer creates for unnamed simulated drawables.
 */
  defaultMaterials: number;

/**
 * Appends one owner row.
 */
  add: IAutoMovieMeasureRenderSimulation.IProps["add"];

/**
 * Receives the phase's analysis gaps.
 */
  gaps: IAutoMovieRenderAnalysisGap[];
}
