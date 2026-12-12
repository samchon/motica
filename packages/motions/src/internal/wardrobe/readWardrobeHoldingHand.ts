import type { AutoMovieHumanSide, IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { AutoMovieMotionHumanEntry } from "../../authoring/AutoMovieMotionHumanEntry";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Select the entered hand that actually holds the wearable. */
export function readWardrobeHoldingHand(
  context: IAutoMovieMotionHumanActionContext,
  props: AutoMovieMotionHumanEntry.IHeld,
): IAutoMovieResult<AutoMovieHumanSide, IAutoMovieMotionError, null> {
  const holding = AutoMovieMotionHumanEntry.holding(context, props.prop);
  const side = props.side ?? holding.at(-1);
  if (side !== undefined && holding.includes(side)) return { success: true, value: side };
  return refuseHumanMotion({
    kind: "affordance",
    axis: props.axis,
    value: props.prop,
    feasible: { kind: "alternatives", values: Object.values(context.entry.holds) },
    reason: props.side === undefined
      ? `no hand holds ${props.prop} as the act starts`
      : `the ${props.side} hand does not hold ${props.prop} as the act starts`,
    fix: `take ${props.prop} up in the ${props.side ?? "left or right"} hand before the act`,
  }, context.offset);
}
