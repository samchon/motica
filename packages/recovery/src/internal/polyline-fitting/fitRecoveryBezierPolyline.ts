import {
  AutoMovieEngineBernsteinAlgebra64,
  AutoMovieEngineBernsteinSubdivision64,
  AutoMovieEngineCurveMath64,
} from "@automovie/engine";
import type {
  AutoMovieBernsteinPolynomial64,
  AutoMovieCubicBezierControls3,
  AutoMovieVector3Tuple,
  IAutoMoviePolylineFit,
  IAutoMoviePolylineFitInput,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Fits a millimetre polyline within tolerance and a span budget.
 *
 * Supply at least two points for an open path or three for a closed path. Omit
 * a repeated closing point and keep neighbours distinct. Declared corners use
 * independent tangents.
 *
 * A two-point span may exceed tolerance. The bound covers correspondence to
 * source chords. The observer receives accepted spans immediately, even before
 * a later failure.
 */
export function fitRecoveryBezierPolyline(
  input: IAutoMoviePolylineFitInput,
  observeCorrespondence?: (
    span: number,
    first: number,
    last: number,
    parameters: readonly number[],
  ) => void,
): IAutoMovieResult<IAutoMoviePolylineFit, IAutoMovieRecoveryError.IAdmission, IAutoMoviePolylineFit | null> {
  function refuse(path: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path, value,
      "A representable ordered millimetre polyline within the declared span budget.",
      reason,
      "Correct the named observation, corner or fit budget before retrying the path.",
    );
  }
  const n: number = input.pointsMm.length;
  if (n < (input.closed ? 3 : 2))
    return refuse("$input.pointsMm", n, "Fitting needs ordered physical observations");
  if (input.toleranceMm <= 0 || input.maxSpans < 1)
    return refuse(
      input.toleranceMm <= 0 ? "$input.toleranceMm" : "$input.maxSpans",
      input.toleranceMm <= 0 ? input.toleranceMm : input.maxSpans,
      "Fitting needs a positive tolerance and a span budget of at least one",
    );
  for (const [index, corner] of input.corners.entries())
    if (corner < 0 || corner >= n)
      return refuse(`$input.corners[${index}]`, corner, "Corner index does not address an observation");
  const source: AutoMovieVector3Tuple[] = input.pointsMm.map(
    (p: Readonly<AutoMovieVector3Tuple>): AutoMovieVector3Tuple => [...p],
  );
  const points: AutoMovieVector3Tuple[] = input.closed
    ? [...source, source[0]!]
    : source;
  const cumulative: number[] = [0];
  for (let i: number = 1; i < points.length; i++) {
    const length: number = distance(points[i - 1]!, points[i]!);
    const total: number = cumulative[i - 1]! + length;
    // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
    if (length <= 0 || total === Infinity || total <= cumulative[i - 1]!)
      return refuse(
        `$input.pointsMm[${i % n}]`, { lengthMm: length, cumulativeMm: total },
        "Adjacent observations collapse or physical length is unresolved",
      );
    cumulative.push(total);
  }
  const knots: Set<number> = new Set([0, points.length - 1]);
  for (const corner of input.corners) knots.add(corner);
  if (input.closed && knots.size === 2) {
    const half: number = cumulative[cumulative.length - 1]! / 2;
    let split: number = 1;
    while (split < n - 1 && cumulative[split]! < half) split++;
    knots.add(split);
  }
  const ordered: number[] = [...knots].sort(
    (a: number, b: number): number => a - b,
  );
  const declared: Set<number> = new Set(input.corners);
  const spans: AutoMovieCubicBezierControls3[] = [];
  const widths: number[] = [];
  let sampleMaximumMm: number = 0,
    polylineUpperEstimateMm: number = 0;
  let handleFallbacks: number = 0;
  let retainedThrough: number = 0;
  function value(complete: boolean): IAutoMoviePolylineFit {
    return {
      curve: {
        type: "cubicBezier",
        name: input.name,
        closed: complete && input.closed,
        unit: "mm",
        phaseUnit: "mm",
        phaseIntervals: widths,
        spans,
      },
      sampleMaximumMm,
      polylineUpperEstimateMm,
      toleranceMet: complete && polylineUpperEstimateMm <= input.toleranceMm,
      observationsPerSpan: (complete ? n : retainedThrough + 1) / spans.length,
      handleFallbacks,
    };
  }
  function retain(failure: IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission>): IAutoMovieResult.IFailure<IAutoMoviePolylineFit | null, IAutoMovieRecoveryError.IAdmission> {
    return { ...failure, value: spans.length === 0 ? null : value(false) };
  }
  function tangent(at: number): AutoMovieVector3Tuple | null {
    if (!input.closed && at === 0) return unit(AutoMovieEngineCurveMath64.sub(points[1]!, points[0]!));
    if (!input.closed && at === n - 1)
      return unit(AutoMovieEngineCurveMath64.sub(points[n - 1]!, points[n - 2]!));
    return unit(
      AutoMovieEngineCurveMath64.sub(
        source[(at + 1) % n]!,
        source[(at + n - 1) % n]!,
      ),
    );
  }
  const work: IFitWorkItem[] = [];
  for (let k: number = ordered.length - 2; k >= 0; k--) {
    const first: number = ordered[k]!,
      last: number = ordered[k + 1]!;
    const left: AutoMovieVector3Tuple | null = declared.has(first % n)
        ? unit(
            AutoMovieEngineCurveMath64.sub(points[first + 1]!, points[first]!),
          )
        : tangent(first);
    const right: AutoMovieVector3Tuple | null = declared.has(last % n)
        ? unit(AutoMovieEngineCurveMath64.sub(points[last - 1]!, points[last]!))
        : tangent(last % n);
    if (left === null || right === null) {
      const index: number = (left === null ? first : last) % n;
      return refuse(`$input.pointsMm[${index}]`, points[index], "Observation tangent is unresolved");
    }
    work.push({
      first,
      last,
      left,
      right: declared.has(last % n) ? right : AutoMovieEngineCurveMath64.scale(right, -1),
    });
  }
  while (work.length > 0) {
    if (spans.length + work.length > input.maxSpans)
      return retain(refuse("$input.maxSpans", { required: spans.length + work.length, limit: input.maxSpans }, "Fitted span budget exhausted"));
    const job: (typeof work)[number] = work.pop()!;
    const p: AutoMovieVector3Tuple[] = points.slice(job.first, job.last + 1);
    const u: number[] = [0];
    for (let i: number = 1; i < p.length; i++)
      u.push(
        u[i - 1]! +
          distance(p[i - 1]!, p[i]!) **
            (input.parameterization === "chord" ? 1 : 0.5),
      );
    const total: number = u[u.length - 1]!;
    for (let i: number = 1; i < u.length; i++) u[i] = u[i]! / total;
    if (!u.every((x: number, i: number): boolean => i === 0 || x > u[i - 1]!))
      return retain(refuse(`$input.pointsMm[${job.first}]`, { first: job.first, last: job.last }, "Fitting parameter intervals are not representable"));
    const arc: number = cumulative[job.last]! - cumulative[job.first]!;
    const weights: number[] = p.map(
      (point: AutoMovieVector3Tuple, i: number): number =>
        ((i > 0 ? distance(point, p[i - 1]!) : 0) +
          (i + 1 < p.length ? distance(point, p[i + 1]!) : 0)) /
        (2 * arc),
    );
    const solved: ISolveResult = solve(p, u, weights, job.left, job.right);
    let controls: AutoMovieBernsteinPolynomial64 = solved.controls;
    if (solved.fallback) handleFallbacks++;
    const initial: IFitErrors | null = error(p, u, controls);
    if (initial === null)
      return retain(refuse(`$input.pointsMm[${job.first}]`, { first: job.first, last: job.last }, "Curve fitting arithmetic is unresolved"));
    let errors: IFitErrors = initial;
    for (
      let round: number = 0;
      round < 4 && errors.bound > input.toleranceMm;
      round++
    ) {
      const d: AutoMovieBernsteinPolynomial64 =
          AutoMovieEngineBernsteinAlgebra64.tangent(controls),
        dd: AutoMovieBernsteinPolynomial64 =
          AutoMovieEngineBernsteinAlgebra64.tangent(d);
      const next: number[] = u.slice();
      for (let i: number = 1; i < u.length - 1; i++) {
        const q: AutoMovieVector3Tuple = AutoMovieEngineCurveMath64.sub(
          AutoMovieEngineBernsteinAlgebra64.value(controls, u[i]!),
          p[i]!,
        );
        const v: AutoMovieVector3Tuple =
            AutoMovieEngineBernsteinAlgebra64.value(d, u[i]!),
          a: AutoMovieVector3Tuple = AutoMovieEngineBernsteinAlgebra64.value(
            dd,
            u[i]!,
          );
        const denominator: number = dot(v, v) + dot(q, a);
        const candidate: number = u[i]! - dot(q, v) / denominator;
        if (candidate > u[i - 1]! && candidate < u[i + 1]!) next[i] = candidate;
      }
      if (
        !next.every(
          (x: number, i: number): boolean => i === 0 || x > next[i - 1]!,
        )
      )
        break;
      const attempted: ISolveResult = solve(
        p,
        next,
        weights,
        job.left,
        job.right,
      );
      const candidate: AutoMovieBernsteinPolynomial64 = attempted.controls;
      if (attempted.fallback) handleFallbacks++;
      const candidateError: IFitErrors | null = error(p, next, candidate);
      if (candidateError === null)
        return retain(refuse(`$input.pointsMm[${job.first}]`, { first: job.first, last: job.last }, "Curve fitting arithmetic is unresolved"));
      if (candidateError.bound >= errors.bound) break;
      for (let i: number = 0; i < u.length; i++) u[i] = next[i]!;
      controls = candidate;
      errors = candidateError;
    }
    if (errors.bound <= input.toleranceMm || p.length === 2) {
      observeCorrespondence?.(spans.length, job.first, job.last, u.slice());
      // A cubic fit carries exactly four Bernstein controls.
      spans.push([controls[0]!, controls[1]!, controls[2]!, controls[3]!]);
      retainedThrough = job.last;
      widths.push(cumulative[job.last]! - cumulative[job.first]!);
      sampleMaximumMm = Math.max(sampleMaximumMm, errors.sample);
      polylineUpperEstimateMm = Math.max(
        polylineUpperEstimateMm,
        errors.bound,
      );
    } else {
      const split: number =
        job.first + Math.max(1, Math.min(p.length - 2, errors.split));
      let center: AutoMovieVector3Tuple = AutoMovieEngineCurveMath64.sub(
        points[split + 1]!,
        points[split - 1]!,
      );
      if (Math.hypot(...center) === 0)
        center = AutoMovieEngineCurveMath64.sub(points[split]!, points[split - 1]!);
      const direction: AutoMovieVector3Tuple | null = unit(center);
      if (direction === null)
        return retain(refuse(`$input.pointsMm[${split}]`, points[split], "Observation tangent is unresolved"));
      work.push({
        first: split,
        last: job.last,
        left: direction,
        right: job.right,
      });
      work.push({
        first: job.first,
        last: split,
        left: job.left,
        right: AutoMovieEngineCurveMath64.scale(direction, -1),
      });
    }
  }
  return { success: true, value: value(true) };
}

/**
 * Solve arclength-weighted two-handle normal equations in the physical chart,
 * following Schneider's tangent-constrained adaptive fit. The local weighted
 * solve and the Bernstein chord estimate govern this implementation.
 * https://github.com/erich666/GraphicsGems/blob/master/gems/FitCurves.c
 */
function solve(
  p: AutoMovieVector3Tuple[],
  u: number[],
  weights: number[],
  left: AutoMovieVector3Tuple,
  right: AutoMovieVector3Tuple,
): ISolveResult {
  const start: AutoMovieVector3Tuple = p[0]!,
    end: AutoMovieVector3Tuple = p[p.length - 1]!;
  let aa: number = 0,
    ab: number = 0,
    bb: number = 0,
    ax: number = 0,
    bx: number = 0;
  for (let i: number = 0; i < p.length; i++) {
    const t: number = u[i]!,
      s: number = 1 - t;
    const a: AutoMovieVector3Tuple = AutoMovieEngineCurveMath64.scale(
      left,
      3 * t * s * s,
    ),
      b: AutoMovieVector3Tuple = AutoMovieEngineCurveMath64.scale(
        right,
        3 * t * t * s,
      );
    const residual: AutoMovieVector3Tuple = AutoMovieEngineCurveMath64.sub(
      p[i]!,
      AutoMovieEngineCurveMath64.add(
        AutoMovieEngineCurveMath64.scale(start, s * s * s + 3 * t * s * s),
        AutoMovieEngineCurveMath64.scale(end, t * t * t + 3 * t * t * s),
      ),
    );
    const weight: number = weights[i]!;
    aa += weight * dot(a, a);
    ab += weight * dot(a, b);
    bb += weight * dot(b, b);
    ax += weight * dot(a, residual);
    bx += weight * dot(b, residual);
  }
  const determinant: number = aa * bb - ab * ab;
  let alpha: number = (ax * bb - bx * ab) / determinant,
    beta: number = (bx * aa - ax * ab) / determinant;
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  const fallback: boolean =
    determinant <= 64 * Number.EPSILON * aa * bb ||
    alpha <= 0 ||
    beta <= 0 ||
    alpha + beta === Infinity;
  if (fallback) {
    alpha = distance(start, end) / 3;
    beta = alpha;
  }
  return {
    controls: [
      start,
      AutoMovieEngineCurveMath64.add(
        start,
        AutoMovieEngineCurveMath64.scale(left, alpha),
      ),
      AutoMovieEngineCurveMath64.add(
        end,
        AutoMovieEngineCurveMath64.scale(right, beta),
      ),
      end,
    ],
    fallback,
  };
}

/**
 * Restrict each matched chord interval and bound its elevated polynomial
 * difference.
 */
function error(
  p: AutoMovieVector3Tuple[],
  u: number[],
  controls: AutoMovieBernsteinPolynomial64,
): IFitErrors | null {
  let sample: number = 0,
    bound: number = 0,
    split: number = Math.floor(p.length / 2);
  for (let i: number = 0; i < p.length; i++)
    sample = Math.max(
      sample,
      distance(
        p[i]!,
        AutoMovieEngineBernsteinAlgebra64.value(controls, u[i]!),
      ),
    );
  for (let i: number = 0; i < p.length - 1; i++) {
    const restricted: AutoMovieBernsteinPolynomial64 =
      AutoMovieEngineBernsteinSubdivision64.restrict(
        controls,
        u[i]!,
        u[i + 1]!,
      );
    const chord: AutoMovieBernsteinPolynomial64 =
      AutoMovieEngineBernsteinAlgebra64.elevate([p[i]!, p[i + 1]!], 3);
    const estimate: number = Math.max(
      ...restricted.map((v: AutoMovieVector3Tuple, j: number): number =>
        distance(v, chord[j]!),
      ),
    );
    if (estimate > bound) {
      bound = estimate;
      split = i + 1;
    }
  }
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  if (sample + bound === Infinity) return null;
  return { sample, bound, split };
}

/**
 * Dot product for the physical least-squares and Newton equations.
 */
function dot(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Euclidean point distance in millimetres.
 */
function distance(
  a: AutoMovieVector3Tuple,
  b: AutoMovieVector3Tuple,
): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Normalize a measurable tangent without inventing a direction at degeneracy.
 */
function unit(a: AutoMovieVector3Tuple): AutoMovieVector3Tuple | null {
  const length: number = Math.hypot(...a);
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  if (length <= 0 || length === Infinity) return null;
  return AutoMovieEngineCurveMath64.scale(a, 1 / length);
}

interface IFitWorkItem {
  first: number;
  last: number;
  left: AutoMovieVector3Tuple;
  right: AutoMovieVector3Tuple;
}

interface IFitErrors {
  sample: number;
  bound: number;
  split: number;
}

interface ISolveResult {
  controls: AutoMovieBernsteinPolynomial64;
  fallback: boolean;
}
