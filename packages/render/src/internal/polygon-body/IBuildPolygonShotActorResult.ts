import type { IAutoMovieMotionError, IAutoMovieProductionRenderLayer, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieRenderHumanPolygon } from "../../scene/AutoMovieRenderHumanPolygon";

export interface IBuildPolygonShotActorResult {
  /**
   * Drawing to mount in the shot scene and dispose when finished.
   */
  drawing: AutoMovieRenderHumanPolygon.IDrawing;
  /**
   * Evaluate the visible actor for an admitted render layer of this shot.
   */
  drawLayer: (layer: IAutoMovieProductionRenderLayer) => IAutoMovieResult<null, IAutoMovieMotionError>;
}
