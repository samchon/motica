import type { IAutoMovieAuthoringDiagnostic } from "../errors/IAutoMovieAuthoringDiagnostic";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieCompiledContractRealization } from "./IAutoMovieCompiledContractRealization";

/** Measured contract realization and the diagnostics that determine acceptance. */
export namespace IAutoMovieRealizeShotContract {
  /**
   * Grade a shot contract against the compiled artifacts that claim to realize
   * it, measuring every outcome from the compiled scene, motions, camera and
   * event samples rather than from the contract's own prose.
   *
   * Opening states are graded at second 0 and closing states at
   * `durationSeconds`. Each event is graded at its source sample's time and
   * passes only when every declared subject resolves, its sample exists and is
   * finite inside its window, and its predicates pass; the sample list itself
   * must name every contract event exactly once. The camera is sampled at 0,
   * every review frame and `durationSeconds`, deduplicated and ascending, and a
   * sample passes only when every required subject resolves, its box intersects
   * the clipped view frustum of the cropped raster, and the box's depth range
   * satisfies the camera's depth-precision constraint. A formation participant
   * must materialize its designed count in contiguous chunks; an actor
   * participant must be a performed scene node.
   *
   * Failure carries the measured report, including independently realized
   * entries, and the originating findings. An unavailable measurement is
   * recorded at the affected entry. Findings follow states, event samples,
   * camera samples, formations and actors in grading order.
   */
  export type IResult = IAutoMovieResult<
    IAutoMovieCompiledContractRealization,
    IAutoMovieAuthoringDiagnostic
  >;
}
