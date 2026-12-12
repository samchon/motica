import type { IAutoMovieResult } from "@automovie/interface";

import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import {
  roundMotionKeyFraction,
  scaleMotionKeyFraction,
  subtractMotionKeyFractions,
  toMotionKeyFraction,
  type IMotionKeyFraction,
} from "../exact-polynomials/motionKeyFraction";
import type { IMotionKeyClock } from "./key-clock/IMotionKeyClock";
import type { IMotionKeyLocation } from "./key-clock/IMotionKeyLocation";
import { prepareSegment } from "./keyframeSearch/prepareSegment";

/** Prepare one clock for all channels and snapshot the key seconds. */
export function prepareMotionKeyClock(
  input: readonly number[],
  axis: (index: number) => string,
  lengthAxis: string,
  used: boolean,
):
  | IAutoMovieResult.ISuccess<IMotionKeyClock, never>
  | IKernelRefusal<"times" | "domain"> {
  if (input.length === 0)
    return {
      success: false,
      type: "times",
      axis: lengthAxis,
      value: 0,
      feasible: null,
      fix: "Add at least one key second.",
    };
  const times: readonly number[] = Object.freeze([...input]);
  for (let key: number = 0; key < times.length; ++key) {
    const second: number = times[key]!;
    if (key > 0 && second <= times[key - 1]!)
      return {
        success: false,
        type: "times",
        axis: axis(key),
        value: second,
        feasible: null,
        fix: "Move this key after the preceding key or merge the keys.",
      };
    // Exact key arithmetic reads only finite seconds.
    if (Math.abs(second) === Infinity)
      return {
        success: false,
        type: "domain",
        axis: axis(key),
        value: second,
        feasible: null,
        fix: "Use a finite key second.",
      };
  }
  const end: number = times.length - 1;
  const exact: IMotionKeyFraction[] = used && end > 0
    ? times.map(toMotionKeyFraction)
    : [];
  const spans: IMotionKeyFraction[] = exact
    .slice(1)
    .map(
      (second: IMotionKeyFraction, i: number): IMotionKeyFraction => subtractMotionKeyFractions(second, exact[i]!),
    );
  const shares: ((t: number) => number)[] = spans.map(
    (span: IMotionKeyFraction, index: number): ((t: number) => number) => {
      const start: number = times[index]!;
      // The binary64 subtraction rounds the same exact difference. The
      // widened span still comes from the rational where subtraction may overflow.
      const step: number = times[index + 1]! - start;
      if (step > 2 ** 1022) {
        const scale: number = 1 / 8;
        const reciprocal: number = 1 / roundMotionKeyFraction(scaleMotionKeyFraction(span, 1n, 8n));
        const origin: number = start * scale;
        return (t: number): number => (t * scale - origin) * reciprocal;
      }
      if (step < 2 ** -1022) {
        const scale: number = 2 ** 512;
        const reciprocal: number = 1 / (step * scale);
        return (t: number): number => (t - start) * scale * reciprocal;
      }
      const reciprocal: number = 1 / step;
      return (t: number): number => (t - start) * reciprocal;
    },
  );
  const segmentOf: ((t: number) => number) | undefined =
    used && end > 0
      ? prepareSegment(times.length, (i: number): number => times[i]!, "next")
      : undefined;

  function locate(t: number): IMotionKeyLocation {
    if (t < times[0]! || end === 0) return { type: "hold", key: 0 };
    if (t > times[end]!) return { type: "hold", key: end };
    if (t === times[end]!) return { type: "key", key: end };
    const segment: number = segmentOf!(t);
    if (t === times[segment]!) return { type: "key", key: segment };
    let share: number | undefined;
    return {
      type: "inside",
      segment,
      get share(): number {
        return (share ??= Math.min(1, shares[segment]!(t)));
      },
    };
  }

  return { success: true, value: { times, spans, locate } };
}

export type { IMotionKeyBoundary } from "./key-clock/IMotionKeyBoundary";
export type { IMotionKeyClock } from "./key-clock/IMotionKeyClock";
export type { IMotionKeyHold } from "./key-clock/IMotionKeyHold";
export type { IMotionKeyInterior } from "./key-clock/IMotionKeyInterior";
export type { IMotionKeyLocation } from "./key-clock/IMotionKeyLocation";
export type { IMotionKeyMeasure } from "./key-clock/IMotionKeyMeasure";
export { bindMotionKeyMeasure } from "./key-clock/bindMotionKeyMeasure";
