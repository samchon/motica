import type { IAutoMovieError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieEngineMotionWarp } from "../../motion/AutoMovieEngineMotionWarp";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import { prepareLerp } from "../keyframes/envelopes/prepareLerp";
import { warpPrepareShare } from "./warpPrepareShare";

/**
 * Prepare warp weight from cumulative chord length, as in Unreal's skew warp.
 */
export function warpPrepareSkew<ErrorT extends IAutoMovieError = never>(
  path: (t: number) => IAutoMovieVector3 | IAutoMovieResult<IAutoMovieVector3, ErrorT, null>,
  start: number,
  end: number,
  step: number,
): IAutoMovieResult<(t: number) => number, ErrorT | AutoMovieEngineMotionWarp.ISkewError, null> {
  if (end <= start || step <= 0) {
    const axis: "end" | "step" = end <= start ? "end" : "step";
    const minimum: number = axis === "end" ? start : 0;
    return {
      success: false,
      value: null,
      errors: [{
        domain: "constraint", kind: "range", severity: "error", cause: axis, axis,
        path: `$input.${axis}`, value: axis === "end" ? end : step,
        expected: `A time greater than ${minimum} s.`,
        reason: axis === "end" ? "A skew warp needs an advancing window" : "A skew warp needs a positive step",
        fix: axis === "end" ? "Place the end after the start." : "Give a positive sampling interval.",
        feasible: { kind: "range", minimum, maximum: null, unit: "s", open: "minimum" },
      }],
    };
  }
  function read(t: number): IAutoMovieResult<IAutoMovieVector3, ErrorT, null> {
    const point: ReturnType<typeof path> = path(t);
    return "success" in point ? point : { success: true, value: point };
  }
  const duration: number = end - start;
  const count: number = Math.max(1, Math.ceil(duration / step));
  const lengths: number[] = [0];
  const first: ReturnType<typeof read> = read(start);
  if (!first.success) return first;
  const warnings: ErrorT[] = [...(first.warnings ?? [])];
  let previous: IAutoMovieVector3 = { ...first.value };
  for (let i: number = 1; i <= count; ++i) {
    const sampled: ReturnType<typeof read> = read(i === count ? end : start + (duration * i) / count);
    warnings.push(...(sampled.warnings ?? []));
    if (!sampled.success) return warnings.length ? { ...sampled, warnings } : sampled;
    const point: IAutoMovieVector3 = { ...sampled.value };
    lengths.push(
      lengths[i - 1]! + AutoMovieEngineVector3.distance(previous, point),
    );
    previous = point;
  }
  const notes: Pick<IAutoMovieResult<never, ErrorT>, "warnings"> = warnings.length ? { warnings } : {};
  const whole: number = lengths[count]!;
  if (whole === 0) return { success: true, value: warpPrepareShare(start, end), ...notes };
  const weights: readonly number[] = lengths.map(
    (length: number): number => length / whole,
  );
  const segments: readonly ((ratio: number) => number)[] = weights
    .slice(0, -1)
    .map((weight: number, i: number): ((ratio: number) => number) => {
      const next: number = weights[i + 1]!;
      return weight === next
        ? (): number => weight
        : prepareLerp(weight, next);
    });
  function value(t: number): number {
    if (t <= start) return 0;
    if (t >= end) return 1;
    const along: number = ((t - start) / duration) * count;
    const i: number = Math.min(count - 1, Math.floor(along));
    return segments[i]!(along - i);
  }
  return { success: true, value, ...notes };
}
