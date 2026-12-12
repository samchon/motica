import type {
  IAutoMovieConstructionProfile,
  IAutoMovieConstructionProfileSource,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";

export function admitConstructionProfileTopology(
  definition: IAutoMovieConstructionProfile,
  source: IAutoMovieConstructionProfileSource,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  for (const loop of definition.loops)
    for (const piece of loop.pieces) {
      const curve: IAutoMovieConstructionProfileSource.ICurve | undefined =
        source.curves.get(piece.source);
      if (curve?.period !== undefined && curve.period <= 0)
        return refuseGeometry(
          "construction",
          `Original piece ${piece.id} has no positive declared period.`,
          { path: `curves.${piece.source}.period`, value: curve.period },
        );
    }
  return { success: true, value: null };
}
