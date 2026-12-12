import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanCustodyRegripRoll,
  IAutoMovieMotionHumanCustodyRegripShift,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanRegrasp,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A held object moved within or with the hand that holds it, without being put
 * down: turned about one of its own axes (a key in a lock, a cap), shifted to
 * another of its grips (a pen turned into a writing grip, a phone from a carry
 * grip to a texting grip), or rolled across the fingers (a coin). Rows name
 * each kind (`HumanRegrasp`).
 *
 * `twist`: the wrist does the turn and the grip holds. The hand, and the object
 * riding it with the offset stored at closure, rotate together about the
 * object's axis line, an affordance whose translation lies on the axis and
 * whose `+X` is its direction, so the object turns about its own axis only; the
 * angle is counter-clockwise looking down the axis.
 *
 * `regrip`: the object moves in the still hand from the grip it is held by to
 * the grip a named affordance takes (`HumanGrasp.hand`, the grip a pick-up of
 * that affordance would close), as the grip window's in-hand motion
 * (`HumanContactWindow.inHand`): its origin on a straight line in the hand and
 * its rotation along the shortest arc, both on one minimum-jerk profile.
 *
 * `roll`: the object rolls without slipping from the forefinger's pad to the
 * little finger's across the relaxed hand, turning about the palm's normal by
 * the distance over its radius (the affordance `axis`'s `radius`).
 *
 * This is the first pass the in-hand manipulation issue states for when the
 * literature gives no deterministic finger-gaiting rule that fits: the digits
 * keep the hand's shape while the object moves, so no digit lifts and replaces;
 * a schedule of digit contacts waits on that rule. A turn beyond the forearm's
 * range would need such regrips between turns.
 *
 * Every kind follows a minimum-jerk profile (Flash and Hogan 1985). Its
 * duration is 0.6 s for a quarter turn, a grip change or a roll across the hand
 * (provisional: a search for measured key-turning and in-hand manipulation
 * times found none), a twist's in proportion to its angle. The hand must hold
 * the object at entry, or the act is refused. Event `done` at the end; the hand
 * keeps the object after.
 */
export function regrasp(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRegrasp.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanRegrasp.IParams = context.params;
  if (context.entry.holds[p.hand] !== p.prop)
    return refuseHumanMotion({
      kind: "base",
      axis: "hand",
      value: p.hand,
      reason: `the ${p.hand} hand does not hold ${p.prop} at the act's start`,
      fix: "take the object up in that hand first",
    }, context.offset);
  const destination: IAutoMovieResult<string, IAutoMovieMotionError, null> = p.kind === "regrip" ? need(p.to, "to", context.offset) : need(p.axis, "axis", context.offset);
  const amount: IAutoMovieResult<number, IAutoMovieMotionError, null> | undefined = p.kind === "twist" ? need(p.angle, "angle", context.offset) : undefined;
  if (!destination.success || amount?.success === false) return {
    success: false,
    value: null,
    errors: [...(destination.success ? [] : destination.errors), ...(amount?.success === false ? amount.errors : [])],
  };
  const move: IAutoMovieMotionHumanCustody.IRegripMove = amount === undefined
    ? shift(p.prop, destination.value, p.kind === "regrip" ? "shift" : "roll")
    : { type: "twist", axis: destination.value, angle: amount.value };
  if (move.type === "twist" && move.angle === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "angle",
      value: move.angle,
      reason: "a twist turns the held object by an angle other than none",
      fix: "give the twist's angle in degrees, positive or negative",
    }, context.offset);
  const duration: number =
    move.type === "twist" ? (QUARTER * Math.abs(move.angle)) / 90 : QUARTER;
  const timed: ReturnType<typeof clock> = clock(context, duration);
  if (!timed.success) return timed;
  const phases: typeof timed.value = timed.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.regrip(context, {
        phases,
        prop: p.prop,
        side: p.hand,
        move,
        start: "start",
        end: "end",
      }),
    ],
  }), timed);
}

function clock(
  context: IAutoMovieMotionHumanActionContext,
  duration: number,
): IAutoMovieResult<IAutoMovieMotionHumanPhases<"start" | "end" | "move" | "done">, IAutoMovieMotionError, null> {
  return AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [{ name: "move", length: duration, fixed: true, event: false }],
    names: { end: "done" },
  });
}

function shift(
  prop: string,
  site: string,
  type: "shift" | "roll",
):
  | IAutoMovieMotionHumanCustodyRegripShift
  | IAutoMovieMotionHumanCustodyRegripRoll {
  return { type, site: { type: "site", entity: prop, site } };
}

/**
 * Seconds for a quarter turn, a grip change or a roll across the hand
 * (provisional: no measured key-turning or in-hand manipulation time was
 * found).
 */
const QUARTER: number = 0.6;

/**
 * A required input, refused when absent.
 */
function need<T>(value: T | undefined, axis: string, filmTime: number): IAutoMovieResult<T, IAutoMovieMotionError, null> {
  if (value === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis,
      value: null,
      reason: `this kind of regrasp needs ${axis}`,
      fix: `give ${axis}`,
    }, filmTime);
  return { success: true, value };
}
