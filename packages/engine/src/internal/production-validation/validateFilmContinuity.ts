import type {
  IAutoMovieContinuityTolerances,
  IAutoMovieResolveBeatProps,
  IAutoMovieValidateFilmContinuity,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { prepareBeatSnapshot } from "../beat-snapshot/resolveBeatSnapshot";
import { compareContinuityBoundary } from "../motion-validation/compareContinuityBoundary";
import { readContinuityTolerances } from "../motion-validation/readContinuityTolerances";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";

/**
 * Resolve end/opening states in playback order and compare adjacent beat
 * boundaries for advisory discontinuity.
 */
export function validateFilmContinuity(
  props: IAutoMovieValidateFilmContinuity.IProps,
): IAutoMovieConstraintValidation {
  const collector: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const tolerances: IAutoMovieContinuityTolerances | null =
    readContinuityTolerances(
      props.positionTolerance,
      props.facingToleranceDeg,
      "$input",
      collector,
    );
  if (tolerances === null || props.beats.length < 2)
    return collector.toValidation();

  const snapshots = props.beats.map(
    (beat: IAutoMovieResolveBeatProps, index: number) => {
      const prepared = prepareBeatSnapshot(beat, `$input.beats[${index}]`);
      if (!prepared.success) collector.items.push(...prepared.errors);
      return prepared.value;
    },
  );
  for (let i: number = 1; i < snapshots.length; ++i) {
    const previous = snapshots[i - 1]!;
    const incoming = snapshots[i]!;
    if (previous === null || incoming === null) continue;
    compareContinuityBoundary(
      previous.sample(props.beats[i - 1]!.shot.duration),
      incoming.sample(0),
      `$input.beats[${i}]`,
      tolerances,
      collector,
      incoming.unresolvedNodes,
    );
  }
  return collector.toValidation();
}
