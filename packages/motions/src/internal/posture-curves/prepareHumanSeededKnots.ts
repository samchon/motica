import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IPrepareHumanAdaptiveKnotsPoint } from "./IPrepareHumanAdaptiveKnotsPoint";
import type { IPrepareHumanAdaptiveKnotsSeededKnots } from "./IPrepareHumanAdaptiveKnotsSeededKnots";
import type { IPrepareHumanAdaptiveKnotsSeededProps } from "./IPrepareHumanAdaptiveKnotsSeededProps";
import type { IPrepareHumanKnotTrajectoryTrajectory } from "./IPrepareHumanKnotTrajectoryTrajectory";
import type { IPrepareHumanSeededKnotsKnots as IKnots } from "./IPrepareHumanSeededKnotsKnots";
import type { IPrepareHumanSeededKnotsSplit as ISplit } from "./IPrepareHumanSeededKnotsSplit";
import { PREPARE_HUMAN_SEEDED_KNOTS_CONVERGED as CONVERGED } from "./PREPARE_HUMAN_SEEDED_KNOTS_CONVERGED";
import { PREPARE_HUMAN_SEEDED_KNOTS_INITIAL as INITIAL } from "./PREPARE_HUMAN_SEEDED_KNOTS_INITIAL";
import { PREPARE_HUMAN_SEEDED_KNOTS_ROUNDING as ROUNDING } from "./PREPARE_HUMAN_SEEDED_KNOTS_ROUNDING";
import { prepareHumanSeededKnotsGauss as gauss } from "./prepareHumanSeededKnotsGauss";
import { prepareHumanSeededKnotsJoin as join } from "./prepareHumanSeededKnotsJoin";

/**
 * AutoKnots where each evaluation is seeded from the knot before it, and a
 * sub-interval converges only where the caller's own condition holds too: a
 * solve whose answer continues its neighbour's (a branch kept, a swivel
 * continued). The initial knots are evaluated in ascending order, each from
 * the one before; a midpoint is evaluated from its sub-interval's first
 * knot.
 * Parameter props: The seeded function, its interval, the tolerance, the extra
 * condition and the limits.
 * Returns: The knots, each with its payload, and their trajectory.
 */
export function prepareHumanSeededKnots<T>(
  props: IPrepareHumanAdaptiveKnotsSeededProps<T>,
): IPrepareHumanAdaptiveKnotsSeededKnots<T> {
  return prepareHumanSeededKnotsResult(props).value;
}

/** Lay the same knots while allowing the exact sample to report a finding. */
export function prepareHumanSeededKnotsResult<T>(
  props: IPrepareHumanAdaptiveKnotsSeededProps<T>,
): IAutoMovieResult.ISuccess<IPrepareHumanAdaptiveKnotsSeededKnots<T>, IAutoMovieMotionError>;
export function prepareHumanSeededKnotsResult<T>(
  props: Omit<IPrepareHumanAdaptiveKnotsSeededProps<T>, "evaluate"> & {
    evaluate(
      t: number,
      near: IPrepareHumanAdaptiveKnotsPoint<T> | undefined,
    ): IPrepareHumanAdaptiveKnotsPoint<T> | IAutoMovieResult<IPrepareHumanAdaptiveKnotsPoint<T>, IAutoMovieMotionError, null>;
  },
): IAutoMovieResult<IPrepareHumanAdaptiveKnotsSeededKnots<T>, IAutoMovieMotionError, null>;
export function prepareHumanSeededKnotsResult<T>(
  props: Omit<IPrepareHumanAdaptiveKnotsSeededProps<T>, "evaluate"> & {
    evaluate(
      t: number,
      near: IPrepareHumanAdaptiveKnotsPoint<T> | undefined,
    ): IPrepareHumanAdaptiveKnotsPoint<T> | IAutoMovieResult<IPrepareHumanAdaptiveKnotsPoint<T>, IAutoMovieMotionError, null>;
  },
): IAutoMovieResult<IPrepareHumanAdaptiveKnotsSeededKnots<T>, IAutoMovieMotionError, null> {
  type IFailure = IAutoMovieResult.IFailure<null, IAutoMovieMotionError>;
  const warnings: IAutoMovieMotionError[] = [];
  function evaluate(
    t: number,
    near: IPrepareHumanAdaptiveKnotsPoint<T> | undefined,
  ): IPrepareHumanAdaptiveKnotsPoint<T> | IFailure {
    const read: ReturnType<typeof props.evaluate> = props.evaluate(t, near);
    if (!("success" in read)) return read;
    warnings.push(...(read.warnings ?? []));
    return read.success ? read.value : { ...read, warnings };
  }
  const refine: number = props.refine ?? 1;
  const deviations: number = props.deviations ?? 1;
  const limit: number = props.maxKnots ?? Infinity;
  const finest: number = props.finest ?? 0;
  function within(error: number, reference: number, width: number): boolean {
    return props.tolerance.kind === "absolute"
      ? error < props.tolerance.absolute * width
      : error <
          props.tolerance.relative *
            (Math.abs(reference) + props.tolerance.scale * width);
  }

  // The instant of `instants` nearest a time strictly inside (a, b), the
  // earlier of two as near; none where no instant lies inside. Without
  // `instants` every time is one.
  const instants: readonly number[] = props.instants ?? [];
  const every: boolean = props.instants === undefined;
  const reached: (t: number) => number = AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
    instants.length,
    (index: number): number => instants[index]!,
  );
  function inside(time: number, a: number, b: number): number | undefined {
    if (every) return time;
    const low: number = reached(time);
    let best: number | undefined;
    for (const j of [low - 1, low]) {
      const at: number | undefined = instants[j];
      if (at === undefined || at <= a || at >= b) continue;
      if (best === undefined || Math.abs(at - time) < Math.abs(best - time))
        best = at;
    }
    return best;
  }

  // Keep the exact endpoints and skip indistinguishable interior seconds.
  const { start, end } = props;
  const grid: number[] = [start];
  for (let i: number = 1; i < INITIAL - 1; ++i) {
    const time: number | undefined = inside(
      start + ((end - start) * i) / (INITIAL - 1),
      start,
      end,
    );
    if (time !== undefined && time > grid[grid.length - 1]! && time < end)
      grid.push(time);
  }
  grid.push(end);
  const initial: number[] =
    props.requiredTimes === undefined
      ? grid
      : [
          ...grid,
          ...props.requiredTimes.filter(
            (time: number): boolean => start < time && time < end,
          ),
        ]
          .sort((a: number, b: number): number => a - b)
          .filter(
            (time: number, i: number, sorted: readonly number[]): boolean =>
              i === 0 || time !== sorted[i - 1],
          );

  // The knots with every tested sub-interval split, until none is left to test
  // or the limit is reached.
  function swept(given: IKnots<T>): IKnots<T> | IFailure {
    let knots: IKnots<T> = given;
    for (;;) {
      const { times, points, status }: IKnots<T> = knots;
      const pending: number = status.filter(
        (s: number): boolean => s < CONVERGED,
      ).length;
      if (pending === 0 || times.length + pending > limit) return knots;
      const trajectory: IPrepareHumanKnotTrajectoryTrajectory = join(
        times,
        points.map(
          (p: IPrepareHumanAdaptiveKnotsPoint<T>): readonly number[] =>
            p.values,
        ),
      );
      // Each sub-interval's split, or its status as it stands.
      const tested: (ISplit<T> | number)[] = [];
      for (const [i, s] of status.entries()) {
        if (s >= CONVERGED) {
          tested.push(s);
          continue;
        }
        const a: number = times[i]!;
        const b: number = times[i + 1]!;
        const h: number = b - a;
        // The tested point: the middle, or the instant nearest it where the
        // function is read only at `instants`.
        const middle: number | undefined = inside((a + b) / 2, a, b);
        // A sub-interval binary64 cannot halve any further is as fine as
        // the time itself resolves, one whose halves would be narrower than
        // the caller's finest is as fine as its readings resolve, and one
        // holding no instant the function is read at is as fine as those
        // instants: it is left converged, unsplit.
        if (
          middle === undefined ||
          middle === a ||
          middle === b ||
          h / 2 < finest
        ) {
          tested.push(CONVERGED);
          continue;
        }
        const point: ReturnType<typeof evaluate> = evaluate(
          middle,
          points[i],
        );
        if ("success" in point) return point;
        const guess: readonly number[] = trajectory.position(middle);
        const integral: readonly number[] = gauss(trajectory, a, b);
        // The integral through the three points by the quadratic through
        // them: Simpson's 1/3 rule where the point is the middle, and at an
        // instant off it the same rule for uneven spacing, as SciPy's
        // `_basic_simpson` integrates unevenly spaced samples (scipy v1.13.0,
        // `scipy/integrate/_quadrature.py`, BSD-3-Clause: `hsum / 6 * (y0
        // (2 - h1 / h0) + y1 hsum^2 / (h0 h1) + y2 (2 - h0 / h1))`).
        const h0: number = middle - a;
        const h1: number = b - middle;
        const centred: boolean = middle === (a + b) / 2;
        const pass: boolean =
          point.values.every((v: number, c: number): boolean => {
            const simpson: number = centred
              ? (h / 6) *
                (points[i]!.values[c]! + 4 * v + points[i + 1]!.values[c]!)
              : (h / 6) *
                ((2 - h1 / h0) * points[i]!.values[c]! +
                  ((h * h) / (h0 * h1)) * v +
                  (2 - h0 / h1) * points[i + 1]!.values[c]!);
            return (
              within(Math.abs(v - guess[c]!), v, 1) &&
              within(Math.abs(simpson - integral[c]!), simpson, h)
            );
          }) &&
          (props.accept?.(point, points[i]!, points[i + 1]!, guess) ?? true);
        tested.push({ time: middle, point, status: s + (pass ? 1 : 0) });
      }
      // Each tested sub-interval split at its midpoint, both halves at the
      // status the test gave.
      knots = {
        times: [
          times[0]!,
          ...tested.flatMap((test, i): number[] =>
            typeof test === "number"
              ? [times[i + 1]!]
              : [test.time, times[i + 1]!],
          ),
        ],
        points: [
          points[0]!,
          ...tested.flatMap((test, i): IPrepareHumanAdaptiveKnotsPoint<T>[] =>
            typeof test === "number"
              ? [points[i + 1]!]
              : [test.point, points[i + 1]!],
          ),
        ],
        status: tested.flatMap((test): number[] =>
          typeof test === "number" ? [test] : [test.status, test.status],
        ),
      };
    }
  }

  // Evaluate each knot from the one before, including the required events.
  const points: IPrepareHumanAdaptiveKnotsPoint<T>[] = [];
  for (const time of initial) {
    const point: ReturnType<typeof evaluate> = evaluate(time, points.at(-1));
    if ("success" in point) return point;
    points.push(point);
  }
  let sweptKnots: ReturnType<typeof swept> = swept({
    times: initial,
    points,
    status: initial.slice(1).map((): number => 0),
  });
  if ("success" in sweptKnots) return sweptKnots;
  let knots: IKnots<T> = sweptKnots;
  for (let pass: number = 0; pass < refine; ++pass) {
    const { times, status }: IKnots<T> = knots;
    const widths: number[] = times
      .slice(1)
      .map((t: number, i: number): number => t - times[i]!);
    const mean: number =
      widths.reduce((sum: number, w: number): number => sum + w, 0) /
      widths.length;
    const spread: number = Math.sqrt(
      widths.reduce(
        (sum: number, w: number): number => sum + (w - mean) * (w - mean),
        0,
      ) / widths.length,
    );
    // Widths equal in exact arithmetic differ by rounding alone, which
    // resets nothing: the excess must pass the interval's own rounding.
    const wide: boolean[] = widths.map(
      (w: number): boolean =>
        w - mean > deviations * spread && w - mean > ROUNDING * (end - start),
    );
    if (!wide.some((reset: boolean): boolean => reset)) break;
    sweptKnots = swept({
      ...knots,
      status: status.map((s: number, i: number): number => (wide[i]! ? 0 : s)),
    });
    if ("success" in sweptKnots) return sweptKnots;
    knots = sweptKnots;
  }
  const values: (readonly number[])[] = knots.points.map(
    (p: IPrepareHumanAdaptiveKnotsPoint<T>): readonly number[] => p.values,
  );
  const value: IPrepareHumanAdaptiveKnotsSeededKnots<T> = {
    times: [...knots.times],
    values,
    payloads: knots.points.map(
      (p: IPrepareHumanAdaptiveKnotsPoint<T>): T => p.payload,
    ),
    trajectory: join(knots.times, values),
  };
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
