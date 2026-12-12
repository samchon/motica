import type { IAutoMovieRecoverySlabGraph } from "@automovie/interface";

import { prepareRecoverySlabGraph } from "./prepareRecoverySlabGraph";

/**
 * Observe which supplied boundary loops share a component in one open scalar
 * slab. The result groups original boundary ordinals and records unsupported
 * source incidence or defects.
 */
export function observeRecoverySlabGraph(
  input: IAutoMovieRecoverySlabGraph.IObserveInput,
): ReturnType<NonNullable<ReturnType<typeof prepareRecoverySlabGraph>["value"]>> {
  const prepared: ReturnType<typeof prepareRecoverySlabGraph> = prepareRecoverySlabGraph(input);
  return prepared.success ? prepared.value(input) : prepared;
}
