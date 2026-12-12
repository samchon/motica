import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { placement } from "./placement";

/** Read the lifted axis point in the admitted station frame. */
export function axis(
  chain: IAutoMovieLoftChain,
  s: number,
): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
  const result: ReturnType<typeof placement> = placement(chain, s);
  return result.success ? { ...result, value: result.value.axis } : result;
}
