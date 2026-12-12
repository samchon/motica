import type { AutoMovieMotionInvertebrate } from "../../../legged/AutoMovieMotionInvertebrate";
import { prepareAlternatingStride } from "./prepareAlternatingStride";

/**
 * Time a spider's alternating tetrapod stride.
 *
 * @see {@link https://doi.org/10.1242/jeb.128.1.427 | Shultz on terrestrial spider footfalls}
 */
export function spiderTetrapod(props: AutoMovieMotionInvertebrate.ITetrapod): AutoMovieMotionInvertebrate.IStrideResult {
  return prepareAlternatingStride(props);
}
