import type { IAutoMovieSoftBodyDomain } from "@automovie/interface";

import type {
  ILiveWearableSoftBodySelection,
} from "./ILiveWearableSoftBodySelection";
import {
  productionSoftBodyUsesMovingBoundary,
} from "./productionSoftBodyUsesMovingBoundary";
import {
  readProductionLiveWearableSoftBodies,
} from "./readProductionLiveWearableSoftBodies";

/**
 * Resolve a shot's share of the authored production-wide live-soft order.
 * Absent selected domains contribute nothing; present static selections and
 * unselected moving domains throw.
 */
export function selectProductionLiveWearableSoftBodies<
  Domain extends Pick<IAutoMovieSoftBodyDomain, "id" | "anchors" | "colliders">,
>(
  domains: readonly Domain[],
  selected: readonly string[],
): ILiveWearableSoftBodySelection<Domain>[] {
  const ordered: string[] = readProductionLiveWearableSoftBodies(selected);
  for (const [index, domain] of domains.entries()) {
    if (
      domains
        .slice(0, index)
        .some((earlier: Domain): boolean => earlier.id === domain.id)
    )
      throw new Error("Compiled soft-body domain ids must be unique.");
    if (
      productionSoftBodyUsesMovingBoundary(domain) &&
      ordered.includes(domain.id) === false
    )
      throw new Error(
        `Live wearable soft body "${domain.id}" declares a moving boundary but the live wearable soft-body selection does not select it.`,
      );
  }
  return ordered.flatMap(
    (
      id: string,
      subjectIndex: number,
    ): { domain: Domain; subjectIndex: number; maxSubjects: number }[] => {
      const domain: Domain | undefined = domains.find(
        (candidate: Domain): boolean => candidate.id === id,
      );
      if (domain === undefined) return [];
      if (productionSoftBodyUsesMovingBoundary(domain) === false)
        throw new Error(
          `Live wearable soft body "${id}" is selected for a live solve but declares no moving boundary.`,
        );
      return [{ domain, subjectIndex, maxSubjects: ordered.length }];
    },
  );
}
