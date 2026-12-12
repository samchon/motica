import type {
  IAutoMovieRecoveryOpenSlabGraph,
} from "@automovie/interface";

import { prepareRecoveryOpenSlabGraph } from "../internal/section-connectivity/prepareRecoveryOpenSlabGraph";

/** Observes ordinary open-arc transport between saved cuts. */
export namespace AutoMovieRecoveryOpenSlabGraph {
  /**
   * Prepares open-slab incidence queries over borrowed millimetre arrays.
   *
   * Keep source arrays aligned and unchanged. Exact aliases require idempotent
   * addresses. Supply complete ordered face candidates and supports for all
   * known defects or critical events. Ordinary pairs retain saved arc ordinals
   * and reversal.
   */
  export function prepare(
    source: IAutoMovieRecoveryOpenSlabGraph.ISource,
  ): ReturnType<typeof prepareRecoveryOpenSlabGraph> {
    return prepareRecoveryOpenSlabGraph(source);
  }
}
