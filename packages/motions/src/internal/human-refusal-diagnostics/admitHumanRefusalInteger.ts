import { createHumanCountRefusal } from "./createHumanCountRefusal";
import { createHumanMotionAbort } from "./humanMotionAbort";

/** Require the authored count to be an integer before comparing it with the floor. */
export function admitHumanRefusalInteger(
  axis: string,
  value: number,
  minimum: number,
  Refusal: typeof createHumanMotionAbort,
): number {
  if (Number.isInteger(value) && value >= minimum) return value;
  throw createHumanCountRefusal(axis, value, minimum, Refusal);
}
