import type {
  AutoMovieVector2Tuple,
  IAutoMovieConicApproximation,
  IAutoMoviePlanarCurveSource,
  IAutoMovieRegisteredConicArc,
} from "@automovie/interface";

import { crossRecoveryConicDirections } from "./crossRecoveryConicDirections";
import { measureRecoveryConicDistance } from "./measureRecoveryConicDistance";
import { recoveryConicResult } from "./recoveryConicResult";
import { validateRecoveryConicApproximation } from "./validateRecoveryConicApproximation";

/**
 * Fits tangent-aligned conics using a sampled radial-displacement criterion.
 *
 * The G1 bitangent conics follow Ahn's control-triangle subdivision (Y. J.
 * Ahn, Conic approximation of planar curves, CAD 33 (2001), 867-872): endpoint
 * tangent interpolation, a positive fullness factor and subdivision into a
 * containing tangent triangle, as the paper's public abstract and section
 * preview establish. Its characterization theorem and error function are not
 * reproduced. This adaptation instead minimizes a sampled maximum
 * radial-correspondence distance: each source point and its conic point lie on
 * one ray from the tangent intersection, and the signed displacement grows
 * with the weight, so bisection balances the positive and negative extremes.
 *
 * Samples at odd 1/32 intervals validate weights fitted on even intervals.
 * Their distance is an observed discrepancy, never a continuous Hausdorff
 * bound, and a complete result covers the chart only under this sampled
 * criterion. Inflections and inadmissible triangles cause bisection. A
 * straight chart takes a collinear quadratic, the conic's degenerate case,
 * when it is collinear to roundoff or, where the control triangle refuses a
 * chart whose curvature keeps its sign, when its samples advance along its
 * chord within `toleranceMm` of it: a bend below its coordinates' roundoff
 * between close inflections, which every depth would otherwise refuse. That
 * primitive's end tangents are its chord's, so G1 holds there only to the
 * tolerance's bend. Incident endpoint jets request exact right and left
 * limits, so supplied breaks keep genuine source corners without
 * finite-difference displacements.
 *
 * @param curve The planar source; its callbacks are borrowed and must be
 *   deterministic.
 * @param options The tolerance in millimetres and the arc, depth and query
 *   budgets.
 * @returns The arcs with their sampled discrepancies, or a partial result
 *   that omits the intervals an exhausted budget left unresolved. A failing
 *   source callback refuses the whole call.
 * @see https://doi.org/10.1016/S0010-4485(00)00110-X
 */
export function approximateRecoveryConicsAhn(
  curve: IAutoMoviePlanarCurveSource,
  options: IAutoMovieConicApproximation.IOptions,
): IAutoMovieConicApproximation.IResult {
  const method: string =
    "Ahn 2001 triangle construction / sampled radial-minimax adaptation";
  const diagnostics: string[] = validateRecoveryConicApproximation(
    curve,
    options,
  );
  let arcs: IAutoMovieRegisteredConicArc[] | undefined;
  let queries: number = 0;
  let unresolved: number = 0;
  const reasons: Map<string, number> = new Map();

  /**
   * Assemble evidence without retaining callback closures or observed samples.
   */
  function result(
    status: "complete" | "partial" | "refused",
  ): IAutoMovieConicApproximation.IResult {
    return recoveryConicResult(method, status, arcs, queries, diagnostics);
  }
  if (diagnostics.length !== 0) return result("refused");
  diagnostics.push(
    "Numerical adaptation: Ahn's full characterization theorem/error function was unavailable; radial-correspondence samples do not certify Hausdorff distance or global minimality.",
  );

  /**
   * Reject corrupt observations rather than creating substitute coordinates.
   */
  function observe(
    t: number,
    order?: 1 | 2 | 3,
    side?: "left" | "right",
  ): Readonly<AutoMovieVector2Tuple> {
    ++queries;
    const p: Readonly<AutoMovieVector2Tuple> =
      order === undefined
        ? curve.evaluate(t)
        : curve.derivative(t, order, side);
    // A source evaluator may reuse a scratch tuple. Snapshot the value now so
    // later source queries cannot change observed points or returned controls.
    return [p[0], p[1]];
  }

  /**
   * Source-minus-origin vectors keep determinants translation invariant.
   */
  function minus(
    a: Readonly<AutoMovieVector2Tuple>,
    b: Readonly<AutoMovieVector2Tuple>,
  ): Readonly<AutoMovieVector2Tuple> {
    return [a[0] - b[0], a[1] - b[1]];
  }

  /**
   * A work item retains only source interval, subdivision depth and its cause.
   */
  interface Interval {
    a: number;
    b: number;
    depth: number;
  }

  /**
   * A radial correspondence needs no nearest-point solve during weight search.
   */
  interface Radial {
    u: number;
    apex: number;
    scale: number;
    idealWeight: number;
  }

  /**
   * Attempt one admissible triangle. Undefined requests source subdivision;
   * callback failures throw and are reported at the operation boundary.
   */
  function fit(interval: Interval): IAutoMovieRegisteredConicArc | undefined {
    const points: Readonly<AutoMovieVector2Tuple>[] = [];
    const first: Readonly<AutoMovieVector2Tuple> = observe(
      interval.a,
      1,
      "right",
    );
    const last: Readonly<AutoMovieVector2Tuple> = observe(
      interval.b,
      1,
      "left",
    );
    const firstNorm: number = Math.hypot(...first);
    const lastNorm: number = Math.hypot(...last);
    if (firstNorm === 0 || lastNorm === 0) return undefined;
    let curvatureSign: number = 0;
    for (let i: number = 0; i <= 32; ++i) {
      const t: number = interval.a + (interval.b - interval.a) * (i / 32);
      points.push(observe(t));
      if (i % 4 === 0) {
        const d1: Readonly<AutoMovieVector2Tuple> =
          i === 0 ? first : i === 32 ? last : observe(t, 1);
        const d2: Readonly<AutoMovieVector2Tuple> = observe(
          t,
          2,
          i === 0 ? "right" : i === 32 ? "left" : undefined,
        );
        const turn: number = crossRecoveryConicDirections(d1, d2);
        const endpoint: boolean = i === 0 || i === 32;
        const jerk: Readonly<AutoMovieVector2Tuple> | undefined = endpoint
          ? observe(t, 3, i === 0 ? "right" : "left")
          : undefined;

        // A numerical critical root can leave a one-ulp parameter residual at
        // the endpoint. The jerk term bounds the resulting acceleration error,
        // including a large original parameter origin; source jets stay intact.
        const allowance: number = endpoint
          ? 128 *
            Number.EPSILON *
            Math.hypot(...d1) *
            (Math.hypot(...d2) +
              Math.max(Math.abs(t), curve.domain.end - curve.domain.start) *
                Math.hypot(...jerk!))
          : 64 *
            Number.EPSILON *
            (Math.abs(d1[0] * d2[1]) + Math.abs(d1[1] * d2[0]));
        if (Math.abs(turn) > allowance) {
          const sign: number = Math.sign(turn);
          if (curvatureSign !== 0 && sign !== curvatureSign) return undefined;
          curvatureSign = sign;
        }
      }
    }
    const p0: Readonly<AutoMovieVector2Tuple> = points[0]!;
    const p2: Readonly<AutoMovieVector2Tuple> = points[32]!;
    const chord: Readonly<AutoMovieVector2Tuple> = minus(p2, p0);
    const chordSquared: number = chord[0] * chord[0] + chord[1] * chord[1];
    const length: number = Math.hypot(...chord);
    if (length === 0) return undefined;
    const determinant: number = crossRecoveryConicDirections(first, last);
    const relativeRoundoff: number = 64 * Number.EPSILON;

    // A conic's degenerate case, the line, within the caller's tolerance:
    // the chart is admitted as the collinear primitive when both endpoint
    // tangents point forward along its chord, its samples advance along the
    // chord, and each lies within toleranceMm of it. It is tried only where
    // the conic construction refuses, so no conic admitted otherwise changes.
    // A chart that bends by less than its coordinates' roundoff, such as a
    // near-flat stretch between two close inflections far from the origin,
    // has samples either side of its chord by roundoff, outside every control
    // triangle at every depth, while its end tangents still differ by more
    // than roundoff; without this it was refused and bisected until the arc
    // budget ran out. The primitive's end tangents are the chord's: they
    // differ from the source's by its bend, which the tolerance bounds through
    // the samples' distance from the chord, not by an angle.
    function straight(): IAutoMovieRegisteredConicArc | undefined {
      if (
        first[0] * chord[0] + first[1] * chord[1] <= 0 ||
        last[0] * chord[0] + last[1] * chord[1] <= 0
      )
        return undefined;
      let previous: number = -Infinity;
      let maximum: number = 0;
      for (const p of points) {
        const offset: Readonly<AutoMovieVector2Tuple> = minus(p, p0);
        const along: number =
          (offset[0] * chord[0] + offset[1] * chord[1]) / chordSquared;
        maximum = Math.max(maximum, Math.abs(crossRecoveryConicDirections(offset, chord)) / length);
        if (
          along < previous ||
          along < 0 ||
          along > 1 ||
          maximum > options.toleranceMm
        )
          return undefined;
        previous = along;
      }
      return {
        domain: [interval.a, interval.b],
        controls: [p0, [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2], p2],
        weight: 1,
        maximumSampleErrorMm: maximum,
      };
    }

    // Parallel tangents admit a line only when the entire sampled chart and
    // both forward endpoint tangents are collinear to binary64 roundoff, or
    // within the tolerance of its chord (`straight`).
    if (Math.abs(determinant) <= relativeRoundoff * firstNorm * lastNorm) {
      const scale: number = Math.max(
        length,
        ...points.map((p: Readonly<AutoMovieVector2Tuple>): number =>
          measureRecoveryConicDistance(p, p0),
        ),
      );
      const allowance: number = relativeRoundoff * scale;
      if (
        first[0] * chord[0] + first[1] * chord[1] <= 0 ||
        last[0] * chord[0] + last[1] * chord[1] <= 0 ||
        Math.abs(crossRecoveryConicDirections(first, chord)) >
          relativeRoundoff * firstNorm * length ||
        Math.abs(crossRecoveryConicDirections(last, chord)) > relativeRoundoff * lastNorm * length
      )
        return straight();
      let previous: number = -Infinity;
      let maximum: number = 0;
      for (const p of points) {
        const offset: Readonly<AutoMovieVector2Tuple> = minus(p, p0);
        const along: number =
          (offset[0] * chord[0] + offset[1] * chord[1]) / chordSquared;
        maximum = Math.max(maximum, Math.abs(crossRecoveryConicDirections(offset, chord)) / length);
        if (along < previous || along < 0 || along > 1 || maximum > allowance)
          return straight();
        previous = along;
      }
      return {
        domain: [interval.a, interval.b],
        controls: [p0, [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2], p2],
        weight: 1,
        maximumSampleErrorMm: maximum,
      };
    }

    // Endpoint tangents must meet forward from the start and backward from
    // the end, otherwise positive-weight coefficients cannot follow the arc.
    const startScale: number = crossRecoveryConicDirections(chord, last) / determinant;
    const endScale: number = crossRecoveryConicDirections(chord, first) / determinant;
    if (startScale <= 0 || endScale >= 0) return straight();
    const p1: Readonly<AutoMovieVector2Tuple> = [
      p0[0] + startScale * first[0],
      p0[1] + startScale * first[1],
    ];
    // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
    if (p1.some((value: number): boolean => Math.abs(value) === Infinity))
      return straight();
    const side: Readonly<AutoMovieVector2Tuple> = minus(p1, p0);
    const area: number = crossRecoveryConicDirections(side, chord);
    // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
    if (area === 0 || Math.abs(area) === Infinity) return straight();
    const samples: Radial[] = [];
    let previousU: number = 0;
    for (let i: number = 1; i < 32; ++i) {
      const offset: Readonly<AutoMovieVector2Tuple> = minus(points[i]!, p0);
      const b1: number = crossRecoveryConicDirections(offset, chord) / area;
      const b2: number = crossRecoveryConicDirections(side, offset) / area;
      const b0: number = 1 - b1 - b2;
      if (b0 <= 0 || b1 <= 0 || b2 <= 0) return straight();
      const root0: number = Math.sqrt(b0);
      const root2: number = Math.sqrt(b2);
      const u: number = root2 / (root0 + root2);
      if (u <= previousU) return straight();
      previousU = u;
      const base: Readonly<AutoMovieVector2Tuple> = [
        (b0 * p0[0] + b2 * p2[0]) / (b0 + b2),
        (b0 * p0[1] + b2 * p2[1]) / (b0 + b2),
      ];
      const idealWeight: number = b1 / (2 * root0 * root2);
      if (root0 === 0 || root2 === 0 || idealWeight <= 0) return straight();
      samples.push({
        u,
        apex: b1,
        scale: measureRecoveryConicDistance(p1, base),
        idealWeight,
      });
    }

    /**
     * Signed distance along a fixed apex ray is monotone in positive weight.
     */
    function residual(sample: Radial, weight: number): number {
      const middle: number = 2 * weight * sample.u * (1 - sample.u);
      const denominator: number = (1 - sample.u) ** 2 + middle + sample.u ** 2;
      return (middle / denominator - sample.apex) * sample.scale;
    }
    const fitting: Radial[] = samples.filter(
      (_sample: Radial, i: number): boolean => i % 2 === 1,
    );
    let low: number = Math.min(
      ...fitting.map((sample: Radial): number => Math.log(sample.idealWeight)),
    );
    let high: number = Math.max(
      ...fitting.map((sample: Radial): number => Math.log(sample.idealWeight)),
    );
    for (let iteration: number = 0; iteration < 48 && low < high; ++iteration) {
      const middle: number = (low + high) / 2;
      const weight: number = Math.exp(middle);
      let minimum: number = 0;
      let maximum: number = 0;
      for (const sample of fitting) {
        const error: number = residual(sample, weight);
        minimum = Math.min(minimum, error);
        maximum = Math.max(maximum, error);
      }
      if (minimum + maximum > 0) high = middle;
      else low = middle;
    }
    const weight: number = Math.exp((low + high) / 2);
    const maximum: number = samples.reduce(
      (error: number, sample: Radial): number =>
        Math.max(error, Math.abs(residual(sample, weight))),
      0,
    );
    if (weight <= 0) return straight();
    return {
      domain: [interval.a, interval.b],
      controls: [p0, p1, p2],
      weight,
      maximumSampleErrorMm: maximum,
    };
  }

  const boundaries: number[] = [
    curve.domain.start,
    ...new Set(curve.breaks),
    curve.domain.end,
  ].sort((a: number, b: number): number => a - b);
  if (boundaries.length - 1 > options.maximumArcs) {
    diagnostics.push(
      "The supplied source intervals already exceed maximumArcs.",
    );
    return result("refused");
  }
  const pending: Interval[] = [];
  for (let i: number = boundaries.length - 2; i >= 0; --i)
    pending.push({ a: boundaries[i]!, b: boundaries[i + 1]!, depth: 0 });
  let leaves: number = pending.length;
  try {
    while (pending.length !== 0) {
      const interval: Interval = pending.pop()!;
      const arc: IAutoMovieRegisteredConicArc | undefined = fit(interval);
      if (
        arc !== undefined &&
        arc.maximumSampleErrorMm <= options.toleranceMm
      ) {
        if (arcs === undefined) arcs = [arc];
        else arcs.push(arc);
        continue;
      }
      const midpoint: number = (interval.a + interval.b) / 2;
      const reason: string =
        arc === undefined
          ? "inadmissible or nonregular tangent triangle"
          : "held-out radial discrepancy exceeds tolerance";
      if (
        interval.depth >= options.maximumDepth ||
        leaves >= options.maximumArcs ||
        midpoint === interval.a ||
        midpoint === interval.b
      ) {
        ++unresolved;
        reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
        continue;
      }
      ++leaves;
      pending.push({ a: midpoint, b: interval.b, depth: interval.depth + 1 });
      pending.push({ a: interval.a, b: midpoint, depth: interval.depth + 1 });
    }
  } catch (error) {
    diagnostics.push(error instanceof Error ? error.message : String(error));
    return result("refused");
  }
  for (const [reason, count] of reasons)
    diagnostics.push(
      `${count} unresolved source interval(s): ${reason}; subdivision budget exhausted.`,
    );
  return result(unresolved === 0 ? "complete" : "partial");
}
