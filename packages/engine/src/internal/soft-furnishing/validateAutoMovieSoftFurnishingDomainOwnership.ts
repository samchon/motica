import type {
  IAutoMovieSoftFurnishing,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { compareCodeUnits } from "../text-order/compareCodeUnits";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import type { IValidateSoftFurnishingDomainOwnershipOwnerShape } from "./IValidateSoftFurnishingDomainOwnershipOwnerShape";
import type { IValidateSoftFurnishingDomainOwnershipOwnersOwner } from "./IValidateSoftFurnishingDomainOwnershipOwnersOwner";

/**
 * Refuse every furnishing after the first, in code-unit id order then source
 * order, that draws an already drawn domain, visiting domains in code-unit
 * order and reporting each duplicate at its source row.
 */
export function validateAutoMovieSoftFurnishingDomainOwnership(
  furnishings: readonly IAutoMovieSoftFurnishing[],
): IAutoMovieConstraintValidation {
  const out: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();
  for (const domain of furnishings
    .map((furnishing: IAutoMovieSoftFurnishing): string => furnishing.domain)
    .filter((id, at, ids): boolean => ids.indexOf(id) === at)
    .sort(compareCodeUnits)) {
    const owners: IValidateSoftFurnishingDomainOwnershipOwnersOwner[] = furnishings
      .map((furnishing, index) => ({ furnishing, index }))
      .filter(({ furnishing }): boolean => furnishing.domain === domain)
      .sort(
        (
          left: { furnishing: IAutoMovieSoftFurnishing; index: number },
          right: { furnishing: IAutoMovieSoftFurnishing; index: number },
        ): number => {
          const compared: number = compareCodeUnits(
            left.furnishing.id,
            right.furnishing.id,
          );
          return compared !== 0 ? compared : left.index - right.index;
        },
      );
    const owner: IValidateSoftFurnishingDomainOwnershipOwnerShape = owners[0]!;
    for (const duplicate of owners.slice(1))
      out.push(
        "type",
        `$input.furnishings[${duplicate.index}].domain`,
        `soft body domain "${domain}" is already drawn by furnishing "${owner.furnishing.id}"`,
        domain,
      );
  }
  return out.toValidation();
}
