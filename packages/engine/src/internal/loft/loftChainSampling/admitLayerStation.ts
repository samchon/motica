import type { IAutoMovieGeometryError, IAutoMovieLoftChain, IAutoMovieResult } from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";

/** Check a station against the principal layers' existing tolerance. */
export function admitLayerStation(
  chain: IAutoMovieLoftChain,
  station: number,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  const bottom: number = chain.layers[0]!.y;
  const top: number = chain.layers[chain.layers.length - 1]!.y;
  return station < bottom - 1e-9 || station > top + 1e-9
    ? refuseGeometry("surface", `Station ${station} is outside chain ${chain.name}`, { path: "$input.station", value: station })
    : { success: true, value: null };
}
