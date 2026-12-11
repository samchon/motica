import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import type { ISurfacesContextPropResult as IHumanSupportStepPlantsSurfacesContextPropResult } from "./ISurfacesContextPropResult";

/**
 * What a support's surfaces are read from: the step's start and props.
 */
export interface ISurfacesContext extends Pick<IAutoMovieMotionHumanActionContext, "notice"> {
  /**
   * The step's start, film seconds.
   */
  offset: number;

  /**
   * A support's affordances and its frame at a film second.
   */
  prop(subject: string): IHumanSupportStepPlantsSurfacesContextPropResult;
}
