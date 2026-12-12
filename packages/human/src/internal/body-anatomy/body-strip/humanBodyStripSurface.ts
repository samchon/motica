import { AutoMovieEngineLoftPoint } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodyStripClamp } from "./humanBodyStripClamp";

/** Surface point of a chain at a chart point, the station clamped into the chain. */
export function humanBodyStripSurface(
  chain: IAutoMovieLoftChain,
  s: number,
  t: number,
): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
  return AutoMovieEngineLoftPoint.point(
    chain,
    humanBodyStripClamp(chain, s),
    t,
  );
}
