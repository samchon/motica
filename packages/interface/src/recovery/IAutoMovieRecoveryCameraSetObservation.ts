import type { IAutoMovieRecoveryImageFeaturesExtraction } from "..";
import type { IAutoMovieRecoveryTrackPair } from "./IAutoMovieRecoveryTrackPair";

/**
 * Feature extraction and pairwise matching for an admitted camera set.
 *
 * An interruption retains completed views and pairs in source order. The
 * comparison count excludes work that was requested but never performed.
 */
export interface IAutoMovieRecoveryCameraSetObservation {
  /** One retained feature population per completed view, in source order. */
  features: IAutoMovieRecoveryImageFeaturesExtraction.IResult[];

  /** One record per completed view pair, with both authored search directions. */
  pairs: (readonly IAutoMovieRecoveryTrackPair[])[number][];

  /**
   * Total actual descriptor comparisons in eligible directed searches across
   * the set.
   */
  descriptorComparisons: number;
}
