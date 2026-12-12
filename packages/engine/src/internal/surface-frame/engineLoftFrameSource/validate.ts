import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftFrameSource,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { sameFrame } from "./sameFrame";

/** Validate a present retained source without changing its meaning. */
export function validate(
  layer: IAutoMovieLoftChain.ILayer,
): IAutoMovieResult<null, IAutoMovieGeometryError, null> {
  const source: IAutoMovieLoftFrameSource.ISource | undefined =
    layer.frameSource;
  if (source === undefined) return { success: true, value: null };
  const derivatives: boolean =
    source.jet === null
      ? layer.frameSlopes === undefined && layer.frameCurvatures === undefined
      : sameFrame(layer.frameSlopes, source.jet.first) &&
        sameFrame(layer.frameCurvatures, source.jet.second);
  if (
    source.axis.jet === undefined ||
    source.station !== layer.y ||
    !sameFrame(layer.frame, source.frame) ||
    !derivatives
  )
    return refuseGeometry(
      "surface",
      `Retained frame source at station ${layer.y} is missing or differs from its layer data`,
      { path: "$input.frameSource", value: layer.y },
    );
  return { success: true, value: null };
}
