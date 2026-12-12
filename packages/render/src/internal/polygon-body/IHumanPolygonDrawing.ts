import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieRenderHumanPolygon } from "../../scene/AutoMovieRenderHumanPolygon";
import type { IHumanPolygonActorFrame } from "./IHumanPolygonActorFrame";

/** A polygon drawing with access to the admitted bone and placement data. */
export interface IHumanPolygonDrawing extends AutoMovieRenderHumanPolygon.IDrawing {
  /** Prepare source-clock drawing against this drawing's actual bone layout. */
  preparePresentation: (
    presentation: AutoMovieRenderHumanPolygon.IPresentation,
  ) => IAutoMovieResult<
    (
      seconds: number,
      actorLocal?: IHumanPolygonActorFrame,
      actorWorld?: IHumanPolygonActorFrame,
    ) => IAutoMovieResult<null, IAutoMovieMotionError>,
    IAutoMovieMotionError
  >;
}
