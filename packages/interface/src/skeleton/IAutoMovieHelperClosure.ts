import type { AutoMovieClinicalAxis } from "../pose/AutoMovieClinicalAxis";
import type { AutoMovieSkinHelperBone } from "./AutoMovieSkinHelperBone";

/**
 * Where a helper meets the helper that closes a fissure with it, as the upper
 * lid meets the lower lid when the eye closes.
 *
 * The helper closes by a positive angle on `axis` and `opposite` by a
 * negative angle on the same axis, both about one pivot, as both lids turn
 * about the globe centre. Their closing turns, this helper's angle and the
 * negation of `opposite`'s, sum to at most `contact`, the angle between the
 * two margins seen from the pivot, where the margins meet. Past it, the turns
 * that close give back the excess in proportion to their own closing, so the
 * margins meet where both turns carried them and never cross, whatever sum
 * of channels, follows and poses turned them. Declare it on one helper of the
 * pair.
 */
export interface IAutoMovieHelperClosure {
  /** The helper that closes the fissure from the other side. */
  opposite: AutoMovieSkinHelperBone;

  /** The clinical axis both helpers close about. */
  axis: AutoMovieClinicalAxis;

  /** The sum of the closing turns at which the margins meet, positive degrees. */
  contact: number;
}
