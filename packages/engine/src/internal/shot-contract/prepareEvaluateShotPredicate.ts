import type {
  IAutoMovieAuthoringDiagnostic,
  IAutoMovieCompiledPredicateResult,
  IAutoMovieResult,
  IAutoMovieShotPredicate,
} from "@automovie/interface";

import { prepareMeasure } from "./prepareMeasure";

/**
 * Measure one typed shot-contract predicate in the compiled artifacts at a
 * shot-local second and compare it with its declared value.
 *
 * A `joint-angle` predicate reads the actor's sampled pose: the joint's angle
 * on the named axis, or zero when the pose leaves that joint at rest. A
 * `position` predicate reads one world coordinate of its selector, and a
 * `distance` predicate the Euclidean distance in metres between two
 * selectors. `==` passes within `tolerance` either way, `<=` passes up to
 * `value + tolerance`, and `>=` from `value - tolerance`.
 *
 * A reference the reader cannot resolve, such as an absent node, a rig
 * without the named bone, an uncompiled motion, an absent landmark or an
 * uncompiled formation, records `actual: null` and carries the original
 * finding. Predicate values, operators and tolerances are caller-admitted data.
 *
 * @param reader The subject reader of the grading call.
 * @param predicate The contract predicate to measure.
 * @returns The reader of the predicate at a shot-local second.
 */
export function prepareEvaluateShotPredicate(
  reader: Parameters<typeof prepareMeasure>[0],
  predicate: IAutoMovieShotPredicate,
): (t: number) => IAutoMovieResult<
  IAutoMovieCompiledPredicateResult,
  IAutoMovieAuthoringDiagnostic
> {
  const { operator, value, tolerance } = predicate;
  const compare: (actual: number) => boolean = operator === "=="
    ? (actual) => Math.abs(actual - value) <= tolerance
    : operator === "<="
      ? prepareAtMost(value + tolerance)
      : prepareAtLeast(value - tolerance);
  const measurement = prepareMeasure(reader, predicate);
  const unresolved: IAutoMovieCompiledPredicateResult = {
    predicate,
    actual: null,
    passed: false,
  };
  if (!measurement.success) return () => ({ ...measurement, value: unresolved });
  return (t) => {
    const actual: number = measurement.value(t);
    return {
      ...measurement,
      value: {
        predicate,
        actual,
        passed: compare(actual),
      },
    };
  };
}

function prepareAtMost(limit: number): (actual: number) => boolean {
  return (actual) => actual <= limit;
}

function prepareAtLeast(limit: number): (actual: number) => boolean {
  return (actual) => actual >= limit;
}
