import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
} from "@automovie/interface";

import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { prepareFixedHeldPropRegrip } from "../held-regrip/prepareFixedHeldPropRegrip";
import { FOREARM } from "./FOREARM";
import { passed } from "./passed";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Moves a held prop with or within its hand without putting it down: twisted
 * with the hand about one of the prop's axes, shifted in a still hand to the
 * grip another of its sites takes, rolled across the fingers, or passed to
 * the performer's other hand.
 */
export function custodyRegrip<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IRegrip<Instant>,
): ReturnType<typeof passed<Instant>> {
  const grip: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(
    context,
    props.side,
    props.prop,
  );
  if (!grip.success) return grip;
  const held: NonNullable<typeof grip.value> = grip.value;
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.time(props.end);
  const motionEnd: number = props.phases.end;
  if (end <= start)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "to",
      value: end,
      feasible: {
        kind: "range",
        minimum: start,
        maximum: motionEnd,
        unit: "s",
        open: "minimum",
      },
      reason: "a regrip needs a window that moves forward",
      fix: "end the move at an instant after it starts",
    }], start);
  const move: IAutoMovieMotionHumanCustody.IRegripMove = props.move;
  if (move.type === "twist" && Math.abs(move.angle) > FOREARM)
    return humanValidationFailure(context, [{
      kind: "reach",
      axis: "move.angle",
      value: move.angle,
      feasible: {
        kind: "range",
        minimum: -FOREARM,
        maximum: FOREARM,
        unit: "degrees",
      },
      reason: `a turn of ${move.angle} degrees exceeds the forearm's whole arc`,
      fix: "turn the prop in several regrips, each within the forearm's arc",
    }], start);
  if (
    (move.type === "shift" || move.type === "roll") &&
    (move.site.entity ?? props.prop) !== props.prop
  )
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "move.site",
      value: move.site.entity,
      feasible: { kind: "alternatives", values: [props.prop] },
      reason: "a regrip moves the hand to a site of the prop it holds",
      fix: "name a site of the held prop",
    }], start);
  if (move.type !== "pass")
    return prepareFixedHeldPropRegrip(context, held, move, {
      start,
      end,
      motionEnd,
    });
  return passed(context, props, held, move, { start, end });
}
