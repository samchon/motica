import type {
  IAutoMovieConstructionProfileSource,
  IAutoMovieGeometryError,
  IAutoMoviePreparedConstructionProfile,
  IAutoMovieResult,
} from "@automovie/interface";

import { createConstructionProfile } from "../internal/construction-profile/createConstructionProfile";

/**
 * Evaluate original piecewise sections through the existing surface/atlas
 * contracts.
 *
 * Each normalized piece coordinate maps affinely to its actual original clock.
 * Complete source2 and actual plane2 use the existing world product rule, with
 * no interpolation, polar restriction or generated chain. Point0 remains
 * independently readable where total2 is unavailable. Source refusals retain
 * their geometry findings.
 *
 * Queried endpoint closure is a binary64 observation. Whole-domain simplicity,
 * topology transitions and cross-face continuity remain separate admission
 * obligations; branch identities survive.
 */
export namespace AutoMovieEngineConstructionProfile {
  /**
   * Prepare the original curves and regions on their retained station and clock
   * intervals. The result copies the declaration and borrows the live source
   * functions. The physical millimetre span and original clock intervals must
   * be finite and increasing. Guide clocks must lie on their named pieces.
   *
   * @param source Pure profile declaration and the original function owners.
   * @returns Prepared atlas, charts and profile readers.
   */
  export function create(
    source: IAutoMovieConstructionProfileSource,
  ): IAutoMovieResult<IAutoMoviePreparedConstructionProfile.IPrepared, IAutoMovieGeometryError, null> {
    return createConstructionProfile(source);
  }
}
