import type { AutoMovieMotionInvertebrate } from "../../../legged/AutoMovieMotionInvertebrate";
import { prepareAlternatingStride } from "./prepareAlternatingStride";

/**
 * Time an insect's alternating tripod stride.
 *
 * @see {@link https://doi.org/10.1242/jeb.078139 | Wosnitza et al. on tripod coordination in Drosophila}
 */
export function insectTripod(props: AutoMovieMotionInvertebrate.ITripod): AutoMovieMotionInvertebrate.IStrideResult {
  return prepareAlternatingStride(props);
}
