import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftViewRead,
  IAutoMovieNativeCoordinate,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { point } from "../loft/engineLoftSectionNative/point";

/**
 * Locate the phase on one half of a native section whose coordinate
 * `component` reaches `target`, by bisection over that monotone half, and
 * refuse a target outside its reach or a residual above the binary64
 * allowance of the section's extents.
 */
export function locateNativeCoordinate(
  inputs: IAutoMovieLoftViewRead.IValues,
  component: 0 | 1,
  half: 1 | -1,
  target: number,
): IAutoMovieResult<
  IAutoMovieNativeCoordinate.IResult,
  IAutoMovieGeometryError,
  IAutoMovieNativeCoordinate.IResult | null
> {
  const preparation = point(inputs);
  if (!preparation.success) return preparation;
  const read = preparation.value;
  let lo: number =
    component === 1
      ? half === 1
        ? -Math.PI / 2
        : Math.PI / 2
      : half === 1
        ? 0
        : Math.PI;
  let hi: number = lo + Math.PI;
  const first = read(lo);
  if (!first.success) return first;
  const last = read(hi);
  const firstCoordinate = first.value[component];
  let best: IAutoMovieNativeCoordinate.IResult = {
    phase: lo,
    point: first.value,
    residual: firstCoordinate - target,
    iterations: 0,
  };
  if (!last.success) return { ...last, value: best };
  const lastCoordinate = last.value[component];
  const lastResidual = lastCoordinate - target;
  if (Math.abs(lastResidual) < Math.abs(best.residual))
    best = { phase: hi, point: last.value, residual: lastResidual, iterations: 0 };
  function refusal(reason: string) {
    return {
      ...refuseGeometry("surface", reason, { path: "$input.target", value: target }),
      value: best,
    };
  }
  if (target < Math.min(firstCoordinate, lastCoordinate) ||
    target > Math.max(firstCoordinate, lastCoordinate))
    return refusal("Native coordinate target is outside the selected original half's reach.");
  const rising: boolean = lastCoordinate > firstCoordinate;
  if (firstCoordinate === lastCoordinate)
    return refusal("Native coordinate half has no monotone nonzero reach.");
  if (best.residual === 0) return { success: true, value: best };
  let iterations: number = 0;
  for (; iterations < 64; ) {
    const phase: number = (lo + hi) / 2;
    if (phase === lo || phase === hi) break;
    const observed = read(phase);
    if (!observed.success) return { ...observed, value: best };
    const sample = observed.value;
    iterations++;
    const residual: number = sample[component] - target;
    if (Math.abs(residual) < Math.abs(best.residual))
      best = { phase, point: sample, residual, iterations };
    if (residual === 0) break;
    if (sample[component] < target === rising) lo = phase;
    else hi = phase;
  }
  best.iterations = iterations;
  const allowance: number =
    32 *
    Number.EPSILON *
    Math.max(1, Math.abs(target), ...inputs.extents.map(Math.abs));
  if (Math.abs(best.residual) > allowance)
    return refusal("Native coordinate inverse has no admitted original-point residual.");
  return { success: true, value: best };
}
