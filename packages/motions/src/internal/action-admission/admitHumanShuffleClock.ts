import type { IAutoMovieMotionError, IAutoMovieMotionHumanStep, IAutoMovieResult } from "@automovie/interface";

import type { IHumanShuffle } from "../locomotion-shuffle/IHumanShuffle";
import { admitHumanWindow } from "./admitHumanWindow";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse steps whose windows are reversed, overlap where a step must land first,
 * or outlast the phases. Instants are sums of the phases' lengths, so each is
 * compared within the rounding those sums can carry.
 */
export function admitHumanShuffleClock<Instant extends string>(
  props: IAutoMovieMotionHumanStep.IShuffle<Instant>,
  shuffle: Pick<
    IHumanShuffle,
    "count" | "lift" | "land" | "trail" | "span" | "end"
  >,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const rounding: number =
    2 * (shuffle.count + 1) * Number.EPSILON * shuffle.end;
  const first: ReturnType<typeof admitHumanWindow> = admitHumanWindow("to", props.end, shuffle.lift, shuffle.land);
  if (!first.success) return first;
  if (props.follow !== undefined && shuffle.trail !== undefined) {
    const follow: ReturnType<typeof admitHumanWindow> = admitHumanWindow(
      "follow.to",
      props.follow.end,
      shuffle.trail.start,
      shuffle.trail.end,
    );
    if (!follow.success) return follow;
    const step: boolean = props.follow.type === "step";
    const earliest: number = step ? shuffle.land : shuffle.lift;
    if (shuffle.trail.start < earliest - rounding)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "follow.from",
        value: props.follow.start,
        feasible: { kind: "range", minimum: earliest, maximum: null, unit: "s" },
        reason: step
          ? `the trailing foot would lift at ${shuffle.trail.start} s, before the first lands at ${shuffle.land} s`
          : `the trailing foot would slide at ${shuffle.trail.start} s, before the first lifts at ${shuffle.lift} s`,
        fix: step
          ? "lift the trailing foot once the first has landed, or drag it"
          : "start the drag once the first foot has lifted",
      });
  }
  if (shuffle.lift + shuffle.count * shuffle.span > shuffle.end + rounding)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "count",
      value: shuffle.count,
      feasible: {
        kind: "range",
        minimum: 1,
        maximum: Math.max(
          1,
          Math.floor(
            (shuffle.end + rounding - shuffle.lift) / shuffle.span,
          ),
        ),
        unit: "",
        whole: true,
      },
      reason: `${shuffle.count} steps of ${shuffle.span} s from ${shuffle.lift} s outlast the ${shuffle.end} s phases`,
      fix: "take fewer steps, or lengthen the phases",
    });
  return { success: true, value: undefined };
}
