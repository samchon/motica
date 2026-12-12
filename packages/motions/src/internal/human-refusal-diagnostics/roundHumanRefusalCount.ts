import { createHumanCountRefusal } from "./createHumanCountRefusal";
import { createHumanMotionAbort } from "./humanMotionAbort";

/** Round the requested count before comparing it with the floor. */
export function roundHumanRefusalCount(
  axis: string,
  value: number,
  minimum: number,
  Refusal: typeof createHumanMotionAbort,
): number {
  const count: number = Math.round(value);
  if (count >= minimum) return count;
  throw createHumanCountRefusal(axis, value, minimum, Refusal);
}
