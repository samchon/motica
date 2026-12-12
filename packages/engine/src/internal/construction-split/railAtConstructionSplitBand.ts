import type { IAutoMovieConstructionSplitBand, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

export function railAtConstructionSplitBand(
  side: IAutoMovieConstructionSplitBand.ISide,
  psi: number,
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  return side.along === undefined ? { success: true, value: side.station } : side.along(psi);
}
