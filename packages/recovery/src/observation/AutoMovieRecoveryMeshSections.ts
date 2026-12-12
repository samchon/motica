import type {
  IAutoMovieRecoveryInput,
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoverySourceLineage,
} from "@automovie/interface";

import {
  extractRecoveryMeshSections,
} from "../internal/section-connectivity/extractRecoveryMeshSections";

/** Automatic section extraction and source-independent cubic publication. */
export namespace AutoMovieRecoveryMeshSections {
  /**
   * Extract automatically placed sections from one registered mesh in
   * millimetres. An optional station limit publishes a sorted prefix and
   * reports incomplete coverage. Progress reports completed work. An optional
   * source-lineage observer receives copied original face addresses even for
   * isolated or locally failed contours.
   */
  export function extract(
    input: IAutoMovieRecoveryInput,
    progress?: AutoMovieRecoveryBudgetCallback.Progress,
    sectionLimit?: number,
    onSourceLineage?: (observation: IAutoMovieRecoverySourceLineage) => AutoMovieRecoveryBudgetCallback.ICheckpointStatus,
  ): ReturnType<typeof extractRecoveryMeshSections> {
    return extractRecoveryMeshSections(
      input,
      progress,
      sectionLimit,
      onSourceLineage,
    );
  }
}
