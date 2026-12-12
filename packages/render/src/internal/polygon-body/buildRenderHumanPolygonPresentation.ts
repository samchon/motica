import type { IAutoMovieHumanSkeleton, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieRenderHumanPolygon } from "../../scene/AutoMovieRenderHumanPolygon";
import { reportSceneRetirement } from "../scene-assembly/reportSceneRetirement";
import type { IHumanPolygonDrawing } from "./IHumanPolygonDrawing";
import { buildHumanPolygon } from "./buildHumanPolygon";

/** Prepare authored presentation on a drawing and return the parts that can play. */
export function buildRenderHumanPolygonPresentation(
  output: Pick<IAutoMovieHumanSkeleton.IOutput, "bones" | "posed">,
  presentation: AutoMovieRenderHumanPolygon.IPresentation,
  options: AutoMovieRenderHumanPolygon.IBuildOptions,
): IAutoMovieResult<AutoMovieRenderHumanPolygon.IPresentationDrawing, IAutoMovieMotionError> {
  const drawing: IHumanPolygonDrawing = buildHumanPolygon(output, options);
  try {
    const prepared: ReturnType<IHumanPolygonDrawing["preparePresentation"]> =
      drawing.preparePresentation(presentation);
    const value: AutoMovieRenderHumanPolygon.IPresentationDrawing =
      Object.assign(drawing, { drawAt: prepared.value });
    return { ...prepared, value };
  } catch (error: unknown) {
    reportSceneRetirement([drawing.dispose], { error });
    throw error;
  }
}
