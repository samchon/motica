import type {
  IAutoMovieConstructionProfile,
  IAutoMovieConstructionProfileSource,
  IAutoMoviePreparedConstructionProfile,
} from "@automovie/interface";

import { createConstructionProfilePhase } from "../internal/construction-profile/createConstructionProfilePhase";

/**
 * Qualified phase readings of actual profile fields, independently of
 * physical2.
 *
 * At a fixed station the original plane is constant in the curve clock. Thus
 * its first and second phase derivatives multiply only the original local
 * derivatives, with the piece's actual affine clock scale and its square. No
 * station or frame derivatives are requested or invented.
 */
export namespace AutoMovieEngineConstructionProfilePhase {
  /**
   * Build a named-piece phase reader from the already admitted sources. It
   * accepts a physical millimetre station on the retained piece and a
   * normalized coordinate in [0, 1]. An absent callback uses the complete
   * local jet.
   *
   * @param source Original curve and plane-frame functions.
   * @param definition The admitted profile declaration.
   * @returns Reader of finite world value and phase derivatives. A null second
   *   derivative keeps the value and first derivative available.
   */
  export function create(
    source: IAutoMovieConstructionProfileSource,
    definition: IAutoMovieConstructionProfile,
  ): IAutoMoviePreparedConstructionProfile.IPrepared["phase"] {
    return createConstructionProfilePhase(source, definition);
  }
}
