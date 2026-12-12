import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanStep, IAutoMovieResult } from "@automovie/interface";

import type { IHumanShuffle } from "../locomotion-shuffle/IHumanShuffle";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse steps that move nothing, repeat a part of a time, or ask a pivot foot
 * to travel or step.
 */
export function admitHumanShuffle<Instant extends string>(
  props: IAutoMovieMotionHumanStep.IShuffle<Instant>,
  shuffle: Pick<
    IHumanShuffle,
    "count" | "travel" | "turn" | "swap" | "airborne"
  >,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const moving: boolean = AutoMovieEngineVector3.length(shuffle.travel) > 0;
  if (!(Number.isInteger(shuffle.count) && shuffle.count >= 1))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "count",
      value: shuffle.count,
      feasible: { kind: "range", minimum: 1, maximum: null, unit: "", whole: true },
      reason: `${shuffle.count} is not a whole number of steps`,
      fix: "give a whole number of steps of at least 1",
    });
  if (
    !moving &&
    shuffle.turn === 0 &&
    !shuffle.swap &&
    shuffle.airborne === undefined
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "travel",
      value: props.travel,
      reason: "the step neither travels, turns, changes lead nor lands a foot",
      fix: "give a horizontal travel in metres, a turn or a new lead, or leave the feet to the base",
    });
  if (props.free === true && props.pivot === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "free",
      value: true,
      reason: "only a step that turns on a pivot foot can leave the other foot free",
      fix: "name the pivot foot, or let the step move both feet",
    });
  if (props.pivot !== undefined && (moving || shuffle.swap))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "pivot",
      value: props.pivot,
      reason: "a pivot foot turns in place, so its stance cannot travel or change lead",
      fix: "drop the pivot, or give no travel and keep the lead",
    });
  if (props.first !== undefined && props.first === props.pivot)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "first",
      value: props.first,
      reason: "the pivot foot turns in place, so it cannot step first",
      fix: "step first with the foot that is not the pivot",
    });
  return { success: true, value: undefined };
}
