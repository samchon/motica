import type {
  IAutoMovieRecoveryInput,
  IAutoMovieRecoveryMeshSections,
  IAutoMovieRecoveryOpenSlabGraph,
} from "@automovie/interface";

import {
  AutoMovieRecoveryOpenSlabGraph,
} from "../geometry/AutoMovieRecoveryOpenSlabGraph";
import {
  observeRecoveryOpenContinuation,
} from "../internal/section-connectivity/observeRecoveryOpenContinuation";

/** Observes open-curve continuation for previously fitted sections. */
export namespace AutoMovieRecoveryOpenContinuation {
  /**
   * Measures adjacent open-arc transport at saved stations.
   *
   * Use the registered source and fitting policy of the section bundle. Verify
   * source and bundle hashes before binding them. Reports and physical stations
   * must align. Saved cubics remain authoritative, and sidecar indices preserve
   * pair direction and material orientation.
   */
  export function observe(
    input: IAutoMovieRecoveryInput,
    bundle: IAutoMovieRecoveryMeshSections,
    progress?: (completed: number, total: number) => void,
  ): ReturnType<typeof observeRecoveryOpenContinuation> {
    return observeRecoveryOpenContinuation(input, bundle, progress);
  }
  /**
   * Prepare source-backed open-slab transport queries for continuation
   * observation.
   */
  export function prepareSlabGraph(
    source: IAutoMovieRecoveryOpenSlabGraph.ISource,
  ): ReturnType<typeof AutoMovieRecoveryOpenSlabGraph.prepare> {
    return AutoMovieRecoveryOpenSlabGraph.prepare(source);
  }
}
