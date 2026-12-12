import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodyRootsNormal } from "./humanBodyRootsNormal";

/** Outward unit normal of a chain at a chart point. */
export function humanBodyRootsOutward(
  chain: IAutoMovieLoftChain,
  s: number,
  t: number,
): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
  return humanBodyRootsNormal(chain, s, t);
}
