import type {
  IAutoMovieMotionInterval,
  IAutoMovieResult,
  IAutoMovieResolveContactEvents,
} from "@automovie/interface";

import type { AutoMovieEngineCompositionContact } from "../../composition/AutoMovieEngineCompositionContact";
import type { AutoMovieEngineMotionBound } from "../../geometry/AutoMovieEngineMotionBound";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import type { IAutoMovieEngineKernelError } from "../../motion/IAutoMovieEngineKernelError";
import { admitKernelResult } from "../validation-shared/admitKernelResult";
import { prepareTimeOfImpact } from "../motion-speed-bounds/prepareTimeOfImpact";
import type { IContinuousContactActiveWindow } from "./IContinuousContactActiveWindow";
import type { IContinuousContactFixedPair } from "./IContinuousContactFixedPair";
import type { IContinuousContactPair } from "./IContinuousContactPair";
import { invalidContinuousContactTime } from "./invalidContinuousContactTime";
import { readContinuousContactPairs } from "./readContinuousContactPairs";
import { refuseContinuousContact } from "./refuseContinuousContact";

/** Prepare pair orientation, activity and geometry before binding paths. */
export function prepareContinuousContact(
  props: AutoMovieEngineCompositionContact.IContinuousProps,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineCompositionContact.IContinuousBinding, never>
  | IKernelRefusal<"pair" | "times"> {
  const count: number = props.shapes.length;
  const pairs: IContinuousContactPair[] = [];
  const activity: IContinuousContactActiveWindow[] = [];
  for (const [slot, { a, b, windows }] of props.pairs.entries()) {
    if (!Number.isInteger(a) || a < 0 || a >= count)
      return refuseContinuousContact("pair", `pairs[${slot}].a`, a, "Supply a collider slot.");
    if (!Number.isInteger(b) || b < 0 || b >= count || b === a)
      return refuseContinuousContact(
        "pair",
        `pairs[${slot}].b`,
        b,
        "Supply a distinct collider slot.",
      );
    if (windows.length === 0)
      return refuseContinuousContact(
        "times",
        `pairs[${slot}].windows.length`,
        0,
        "Supply an active window.",
      );

    let previousEnd: number = -Infinity;
    for (const [index, { start, end }] of windows.entries()) {
      if (start < previousEnd)
        return refuseContinuousContact(
          "times",
          `pairs[${slot}].windows[${index}].start`,
          start,
          "Supply a start at or after the preceding end.",
        );
      if (end <= start)
        return refuseContinuousContact(
          "times",
          `pairs[${slot}].windows[${index}].end`,
          end,
          "Supply an end after the start.",
        );
      activity.push({ start, end, slot });
      previousEnd = end;
    }
    pairs.push({ a, b, slot, low: Math.min(a, b), high: Math.max(a, b) });
  }

  const identities: IContinuousContactPair[] = [...pairs].sort(
    (a: IContinuousContactPair, b: IContinuousContactPair): number => a.low - b.low || a.high - b.high,
  );
  for (let i: number = 1; i < identities.length; ++i) {
    const previous: IContinuousContactPair = identities[i - 1]!;
    const pair: IContinuousContactPair = identities[i]!;
    if (previous.low === pair.low && previous.high === pair.high)
      return refuseContinuousContact(
        "pair",
        `pairs[${pair.slot}]`,
        pair.slot,
        "Declare each unordered collider pair once with all its active windows.",
      );
  }

  // Sort the lower bounds once as in FCL's sweep-and-prune setup. Use active
  // seconds instead of AABB coordinates, and keep caller slots for the result.
  // https://github.com/flexible-collision-library/fcl/blob/ae86ecde788086110f8a4cea54ae1949df8a21d3/include/fcl/broadphase/broadphase_SSaP-inl.h#L166
  activity.sort(
    (a: IContinuousContactActiveWindow, b: IContinuousContactActiveWindow): number =>
      a.start - b.start || a.slot - b.slot,
  );
  const fixed: readonly IContinuousContactFixedPair[] = pairs.map(
    ({ a, b }: IContinuousContactPair): IContinuousContactFixedPair => {
      const geometry = prepareTimeOfImpact(props.shapes[a]!, props.shapes[b]!);
      return { a, b, geometry: geometry.success ? geometry.value : undefined };
    },
  );

  return {
    success: true,
    value: {
      preparePaths(
        paths: readonly IAutoMovieResolveContactEvents.IContinuousPath[],
      ): IAutoMovieResult<
        IAutoMovieResolveContactEvents.IContinuousRead,
        IAutoMovieEngineKernelError<"count" | "path">,
        null
      > {
        if (paths.length !== count)
          return admitKernelResult({
            success: false,
            type: "count",
            axis: "paths.length",
            value: paths.length,
            feasible: {
              type: "range",
              minimum: count,
              maximum: count,
              unit: "slots",
            },
            fix: "Supply one path for every collider slot.",
          });
        const bound: (
          | AutoMovieEngineMotionBound.IImpact
          | "coverage"
          | "pair"
        )[] = [];
        const errors: IAutoMovieEngineKernelError<"path">[] = [];
        for (const [slot, { a, b, geometry }] of fixed.entries()) {
          if (geometry === undefined) {
            bound.push("pair");
            continue;
          }
          const prepared = geometry.preparePaths(paths[a]!, paths[b]!);
          if (!prepared.success)
            for (const error of prepared.errors)
              if (error.cause === "path") {
                const axis: string = `pairs[${slot}].${error.axis}`;
                errors.push({ ...error, cause: error.cause, axis, path: `$input.${axis}` });
              }
          bound.push(prepared.success ? prepared.value : "coverage");
        }
        if (errors.length !== 0) return { success: false, value: null, errors };
        return {
          success: true,
          value: {
            first(
              interval: IAutoMovieMotionInterval,
              maximumBracket?: number,
            ): ReturnType<
              IAutoMovieResolveContactEvents.IContinuousRead["first"]
            > {
              if (interval.end < interval.start)
                return invalidContinuousContactTime({
                  start: interval.start,
                  end: interval.end,
                });
              if (maximumBracket !== undefined && maximumBracket <= 0)
                return invalidContinuousContactTime(maximumBracket, "maximumBracket");
              if (interval.start === interval.end)
                return { success: true, value: { type: "clear" } };
              return readContinuousContactPairs(
                activity,
                bound,
                interval.start,
                interval.end,
                false,
                maximumBracket,
              );
            },
            terminal(
              time: number,
            ): ReturnType<
              IAutoMovieResolveContactEvents.IContinuousRead["terminal"]
            > {
              return readContinuousContactPairs(activity, bound, time, time, true);
            },
          },
        };
      },
    },
  };
}
