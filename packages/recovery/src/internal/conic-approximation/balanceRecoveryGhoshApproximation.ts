import type {
  IAutoMovieCurveDomain,
  IAutoMovieGhoshConicApproximationBalance,
  IAutoMovieGhoshConicApproximationDisplacement,
} from "@automovie/interface";

import { displaceRecoveryGhoshApproximation } from "./displaceRecoveryGhoshApproximation";

/**
 * Balances sampled normal displacement extrema within a weight bracket.
 *
 * Initial source nodes bracket the witnessed displacement peaks.
 * Golden-section refinement locates each peak between nodes; its source
 * coordinate then joins the coefficient bisection, and the two signed lobes
 * are balanced again. This is the extrema and equioscillation criterion of
 * Ghosh et al. (2007), sections 3.2-3.3 and 6, without taking a fixed grid's
 * maximum for the supremum. Finite peak brackets still cannot certify that an
 * arbitrary callback has no unwitnessed extrema. Source endpoints have zero
 * displacement by exact endpoint interpolation.
 *
 * @param sample The source point and normal at a parameter.
 * @param domain The chart's parameter interval.
 * @param bounds The weight bracket.
 * @param maximumExchanges The exchange budget.
 * @param roundoffMm The coordinates' roundoff in millimetres.
 * @returns Weight and maximum measured displacement, or `undefined` when
 *   the exchanges run out or a normal is invalid.
 */
export function balanceRecoveryGhoshApproximation(
  sample: IAutoMovieGhoshConicApproximationBalance.Sample,
  domain: IAutoMovieCurveDomain,
  bounds: IAutoMovieGhoshConicApproximationBalance.IWeightBracket,
  maximumExchanges: number,
  roundoffMm: number,
): IAutoMovieGhoshConicApproximationBalance.IValue | undefined {
  /**
   * A cached source point/normal already expressed in the tangent triangle.
   */
  type Coordinate = IAutoMovieGhoshConicApproximationDisplacement.ICoordinate;

  /**
   * A fitting witness has a source parameter so its neighboring peaks can be
   * bracketed.
   */
  interface Witness {
    t: number;
    coordinate: Coordinate;
  }

  /**
   * One observed normal displacement, signed in the source's orientation.
   */
  interface Observation {
    t: number;
    d: number;
  }
  const cache: Map<number, Coordinate> = new Map();
  const witnesses: Witness[] = [];
  const ratio: number = (Math.sqrt(5) - 1) / 2;
  const goldenIterations: number = Math.ceil(53 / Math.log2(1 / ratio));
  const parameterRoundoff: number =
    128 *
    Number.EPSILON *
    Math.max(Math.abs(domain.start), Math.abs(domain.end), domain.end - domain.start);

  /**
   * Reuse deterministic borrowed callbacks, retaining only call-local
   * snapshots.
   */
  function coordinate(t: number): Coordinate | undefined {
    const existing: Coordinate | undefined = cache.get(t);
    if (existing !== undefined) return existing;
    const value: Coordinate | undefined = sample(t);
    if (value !== undefined) cache.set(t, value);
    return value;
  }

  /**
   * Every candidate uses the same normal graph and triangle-branch admission.
   */
  function observe(t: number, rho: number): number | undefined {
    const value: Coordinate | undefined = coordinate(t);
    return value === undefined
      ? undefined
      : displaceRecoveryGhoshApproximation(value, rho);
  }

  /**
   * A signed-lobe sum vanishes precisely at the witnessed equioscillation.
   */
  function imbalance(rho: number): ILobeBalance | undefined {
    let positive: number = 0;
    let negative: number = 0;
    for (const witness of witnesses) {
      const d: number | undefined = displaceRecoveryGhoshApproximation(
        witness.coordinate,
        rho,
      );
      if (d === undefined) return undefined;
      positive = Math.max(positive, d);
      negative = Math.min(negative, d);
    }
    return { signedSum: positive + negative, maximum: Math.max(positive, -negative) };
  }

  /**
   * Refine an observed local absolute maximum without increasing a fixed grid.
   */
  function peak(
    a: Observation,
    center: Observation,
    b: Observation,
    rho: number,
  ): Observation | undefined {
    let left: number = a.t;
    let right: number = b.t;
    let x: number = right - ratio * (right - left);
    let y: number = left + ratio * (right - left);
    let dx: number | undefined = observe(x, rho);
    let dy: number | undefined = observe(y, rho);
    if (dx === undefined || dy === undefined) return undefined;
    let best: Observation = center;
    for (let iteration: number = 0; iteration < goldenIterations; ++iteration) {
      if (Math.abs(dx) > Math.abs(best.d)) best = { t: x, d: dx };
      if (Math.abs(dy) > Math.abs(best.d)) best = { t: y, d: dy };
      if (right - left <= parameterRoundoff) break;
      if (Math.abs(dx) < Math.abs(dy)) {
        left = x;
        x = y;
        dx = dy;
        y = left + ratio * (right - left);
        dy = observe(y, rho);
        if (dy === undefined) return undefined;
      } else {
        right = y;
        y = x;
        dy = dx;
        x = right - ratio * (right - left);
        dx = observe(x, rho);
        if (dx === undefined) return undefined;
      }
    }
    return best;
  }
  for (let i: number = 1; i < 32; ++i) {
    const t: number = domain.start + ((domain.end - domain.start) * i) / 32;
    const value: Coordinate | undefined = coordinate(t);
    if (value === undefined) return undefined;
    witnesses.push({ t, coordinate: value });
  }
  for (let exchange: number = 0; exchange < maximumExchanges; ++exchange) {
    let left: number = bounds.lower;
    let right: number = bounds.upper;
    const el: ILobeBalance | undefined = imbalance(left);
    const er: ILobeBalance | undefined = imbalance(right);
    if (el === undefined || er === undefined) return undefined;
    const numericalConic: boolean = Math.max(el.maximum, er.maximum) <= roundoffMm;
    if (!numericalConic && el.signedSum * er.signedSum > 0) return undefined;
    let rho: number = (left + right) / 2;
    for (
      let iteration: number = 0;
      !numericalConic && iteration < 32;
      ++iteration
    ) {
      rho = (left + right) / 2;
      const error: ILobeBalance | undefined = imbalance(rho);
      if (error === undefined) return undefined;
      if (error.signedSum * el.signedSum > 0) left = rho;
      else right = rho;
    }
    const measured: ILobeBalance | undefined = imbalance(rho);
    if (measured === undefined) return undefined;
    if (measured.maximum <= roundoffMm) return { rho, maximumSampleErrorMm: measured.maximum };
    witnesses.sort((a: Witness, b: Witness): number => a.t - b.t);
    const observations: Observation[] = [{ t: domain.start, d: 0 }];
    for (const witness of witnesses) {
      const d: number | undefined = displaceRecoveryGhoshApproximation(
        witness.coordinate,
        rho,
      );
      if (d === undefined) return undefined;
      observations.push({ t: witness.t, d });
    }
    observations.push({ t: domain.end, d: 0 });
    let maximum: number = measured.maximum;
    const located: Observation[] = [];
    for (let i: number = 1; i + 1 < observations.length; ++i) {
      const before: Observation = observations[i - 1]!;
      const middle: Observation = observations[i]!;
      const after: Observation = observations[i + 1]!;
      if (
        Math.abs(middle.d) >= Math.abs(before.d) &&
        Math.abs(middle.d) >= Math.abs(after.d) &&
        (Math.abs(middle.d) > Math.abs(before.d) ||
          Math.abs(middle.d) > Math.abs(after.d))
      ) {
        const found: Observation | undefined = peak(before, middle, after, rho);
        if (found === undefined) return undefined;
        located.push(found);
        maximum = Math.max(maximum, Math.abs(found.d));
      }
    }
    if (maximum <= measured.maximum + roundoffMm) return { rho, maximumSampleErrorMm: maximum };
    let added: boolean = false;
    for (const found of located) {
      if (witnesses.some((witness: Witness): boolean => witness.t === found.t))
        continue;
      const value: Coordinate | undefined = coordinate(found.t);
      if (value === undefined) return undefined;
      witnesses.push({ t: found.t, coordinate: value });
      added = true;
    }
    if (!added) return undefined;
  }
  return undefined;
}

/** Signed extrema balance and maximum absolute displacement in millimetres. */
interface ILobeBalance {
  signedSum: number;
  maximum: number;
}
