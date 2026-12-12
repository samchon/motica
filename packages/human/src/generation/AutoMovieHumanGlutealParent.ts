import type {
  IAutoMovieHumanGlutealParent,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanGlutealParentCreate } from "../internal/trunk/gluteal-parent/humanGlutealParentCreate";
import { humanGlutealParentTrunkOnly } from "../internal/trunk/gluteal-parent/humanGlutealParentTrunkOnly";

/** Source-native parent chords for a gluteal footprint; no emitted skin is read. */
export namespace AutoMovieHumanGlutealParent {
  /** Read one actual trunk without inventing an unrelated leg parent. */
  export function trunkOnly(
    part: IAutoMovieViewPart,
  ): IAutoMovieResult<IAutoMovieHumanGlutealParent.IParent, IAutoMovieGeometryError, null> {
    return humanGlutealParentTrunkOnly(part);
  }

  /**
   * Prepare the actual trunk and same leg once; values and jets remain separate
   * capabilities.
   */
  export function create(
    trunk: IAutoMovieViewPart,
    leg: IAutoMovieHumanGlutealParent.ICreateLeg,
  ): IAutoMovieResult<IAutoMovieHumanGlutealParent.IParent, IAutoMovieGeometryError, null> {
    return humanGlutealParentCreate(trunk, leg);
  }
}
