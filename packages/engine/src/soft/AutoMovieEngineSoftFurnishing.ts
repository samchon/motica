import {
  type IAutoMovieLowerSoftFurnishing,
  type IAutoMovieSoftFurnishing,
  type IAutoMovieSoftFurnishingFrame,
  type IAutoMovieValidateSoftFurnishings,
  type IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { prepareLowerSoftFurnishing as prepareLowerSoftFurnishingInternal } from "../internal/soft-furnishing/prepareLowerSoftFurnishing";
import { validateAutoMovieSoftFurnishingDomainOwnership as validateAutoMovieSoftFurnishingDomainOwnershipInternal } from "../internal/soft-furnishing/validateAutoMovieSoftFurnishingDomainOwnership";
import { validateSoftFurnishings as validateSoftFurnishingsInternal } from "../internal/soft-furnishing/validateSoftFurnishings";

/** Public operations for Auto Movie Engine Soft Furnishing. */
export namespace AutoMovieEngineSoftFurnishing {
  /**
   * Prepare the lowering of one typed furnishing into a cloth surface and
   * explicit rest/solved/not-run/unsupported status, read at a shot second.
   * Domain/reference/state/budget failures are reported before solve; unexpected
   * numeric integration failures can still throw. No production/viewer currently
   * calls this public lowering API.
   */
  export function prepareLowerSoftFurnishing(
    props: Omit<IAutoMovieLowerSoftFurnishing.IProps, "time">,
  ): (t: number) => IAutoMovieSoftFurnishingFrame {
    return prepareLowerSoftFurnishingInternal(props);
  }

  /**
   * Refuse duplicate typed furnishing bindings to the same world-space cloth
   * domain, independently of building grouping. Domain and furnishing ids use
   * code-unit order; source indices still identify the original conflicting
   * rows.
   */
  export function validateAutoMovieSoftFurnishingDomainOwnership(
    furnishings: readonly IAutoMovieSoftFurnishing[],
  ): IAutoMovieConstraintValidation {
    return validateAutoMovieSoftFurnishingDomainOwnershipInternal(furnishings);
  }

  /**
   * Join typed furnishings to domains, supports and room volumes, then inspect
   * held rest particles.
   */
  export function validateSoftFurnishings(
    props: IAutoMovieValidateSoftFurnishings.IProps,
  ): IAutoMovieConstraintValidation {
    return validateSoftFurnishingsInternal(props);
  }
}
