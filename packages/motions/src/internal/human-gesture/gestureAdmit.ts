import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanGesture,
  IAutoMovieResult,
} from "@automovie/interface";

import { GESTURE_STROKE_HANDS } from "./GESTURE_STROKE_HANDS";
import type { GestureHands } from "./GestureHands";
import type { IAdmittedGesture } from "./IAdmittedGesture";
import type { IGestureStrokeRhythm } from "./IGestureStrokeRhythm";
import { BOW } from "./gesture-admit/BOW";
import { DEEPEST_BOW } from "./gesture-admit/DEEPEST_BOW";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * A gesture's admitted counts and the hands it moves: its stroke count (the
 * parameter or the kind's rhythm), its hold, its bow depth within
 * `DEEPEST_BOW`, a point's target, a fist pump's count and pump, and an aimed
 * digit's shape, then the sides its kind moves (`GESTURE_STROKE_HANDS`).
 *
 * @param p The gesture's parameters.
 * @param rhythm The kind's rhythm.
 * @param dominant The performer's dominant hand, the one hand that moves when
 * the author names none.
 * @returns The admitted counts and the moving sides.
 * @throws {Error} For a bad count, hold or depth, a point without a
 * target, a fist pump without its count or pump or with a drop not above 0,
 * or an aim without a shape.
 */
export function gestureAdmit(
  p: IAutoMovieMotionHumanGesture.IParams,
  rhythm: IGestureStrokeRhythm,
  dominant: AutoMovieHumanSide,
): IAutoMovieResult<IAdmittedGesture, IAutoMovieMotionError, null> {
  const given: number = p.count ?? rhythm.cycles;
  const cycles: number = Math.round(given);
  if (!(cycles >= 1)) return {
    success: false,
    value: null,
    errors: [createHumanRangeRefusal("count", given, {
      kind: "range", minimum: 1, maximum: null, unit: "", whole: true,
    }, toHumanMotionError)],
  };
  const hold: number = p.hold ?? 0;
  const held: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", hold, {
    kind: "range", minimum: 0, maximum: null, unit: "s",
  });
  if (!held.success) return held;
  const depth: number = p.depth ?? BOW;
  if (p.kind === "bow") {
    const bowed: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("depth", depth, {
      kind: "range", minimum: 0, maximum: DEEPEST_BOW, unit: "degrees", open: "minimum",
    });
    if (!bowed.success) return bowed;
  }
  if (p.kind === "point" && p.target === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "target",
      value: undefined,
      reason: "Pointing needs a target",
      fix: "give the point gesture a target",
    });
  if (p.kind === "fistPump") {
    if (p.count === undefined)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "count",
        value: undefined,
        reason: "A fist pump has no measured count of its own",
        fix: "give the fistPump gesture a count of pumps",
      });
    if (p.pump === undefined)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "pump",
        value: undefined,
        reason: "A fist pump has no measured place or drop of its own",
        fix: "give the fistPump gesture a pump with its place and drop",
      });
    const drop: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("pump.drop", p.pump.drop, {
      kind: "range", minimum: 0, maximum: null, unit: "arm lengths", open: "minimum",
    });
    if (!drop.success) return drop;
  }
  if (p.aim !== undefined && p.shape === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "aim",
      value: p.aim,
      reason:
        "an aim points a digit of the hand's emblem shape, and no shape is given",
      fix: "give the gesture a shape whose digit is aimed, or leave out aim",
    });
  const sides: AutoMovieHumanSide[] = ((): AutoMovieHumanSide[] => {
    const which: GestureHands = GESTURE_STROKE_HANDS[p.kind];
    return which === "both"
      ? ["left", "right"]
      : which === "one"
        ? [p.hand ?? dominant]
        : [];
  })();
  return { success: true, value: { cycles, hold, depth, sides } };
}
