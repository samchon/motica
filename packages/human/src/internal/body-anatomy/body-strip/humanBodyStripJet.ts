import { AutoMovieEngineLoftJet } from "@automovie/engine";
import type { IAutoMovieGeometryError, IAutoMovieLoftChain, IAutoMovieLoftSurfaceJet, IAutoMovieResult } from "@automovie/interface";

import { humanBodyStripClamp } from "./humanBodyStripClamp";

/** Read a supported analytic jet. A legacy chain uses its sampled surface. */
export function humanBodyStripJet(
  chain: IAutoMovieLoftChain,
  s: number,
  t: number,
): IAutoMovieResult<IAutoMovieLoftSurfaceJet | null, IAutoMovieGeometryError, null> {
  return AutoMovieEngineLoftJet.carries(chain)
    ? AutoMovieEngineLoftJet.at(chain, humanBodyStripClamp(chain, s), t)
    : { success: true, value: null };
}
