import type { IAutoMovieMotionHumanBallet, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { BALLET_STEP_TURNOUT } from "./BALLET_STEP_TURNOUT";
import type { IBalletStepAdmitted } from "./IBalletStepAdmitted";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Admit a ballet step: a turnout within the hips' external rotation
 * (`TURNOUT` by default), one of the five positions of the feet, and one or
 * two turns.
 *
 * @param p The turnout, the position and the turns.
 * @param outward The hips' lesser external rotation, degrees.
 * @returns The admitted values or every field outside its range.
 */
export function admitBalletStep(
  p: Pick<
    IAutoMovieMotionHumanBallet.IParams,
    "turnout" | "position" | "turns"
  >,
  outward: number,
): IAutoMovieResult<IBalletStepAdmitted, IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  const turnout: number = p.turnout ?? BALLET_STEP_TURNOUT;
  if (turnout < 0 || turnout > outward)
    errors.push(toHumanMotionError({
      kind: "parameter",
      axis: "turnout",
      value: turnout,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: outward,
        unit: "degrees",
      },
      reason: `a turnout of ${turnout} degrees exceeds the hip's external rotation of ${outward.toFixed(0)} degrees`,
      fix: `turn out at most ${outward.toFixed(0)} degrees`,
    }));
  const position: number = Math.round(p.position ?? 1);
  if (position < 1 || position > 5)
    errors.push(toHumanMotionError({
      kind: "parameter",
      axis: "position",
      value: position,
      feasible: { kind: "alternatives", values: ["1", "2", "3", "4", "5"] },
      reason: `ballet has five positions of the feet, not ${position}`,
      fix: "name a position from one to five",
    }));
  const turns: number = p.turns ?? 1;
  if (!(turns === 1 || turns === 2))
    errors.push(toHumanMotionError({
      kind: "parameter",
      axis: "turns",
      value: turns,
      feasible: { kind: "alternatives", values: ["1", "2"] },
      reason: `a pirouette here turns once or twice, not ${turns} times`,
      fix: "ask for a single or a double pirouette",
    }));
  return errors.length === 0
    ? { success: true, value: { turnout, position, turns } }
    : { success: false, value: null, errors };
}
