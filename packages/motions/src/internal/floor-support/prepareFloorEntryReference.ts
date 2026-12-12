import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IFloorEntryStart } from "./IFloorEntryStart";
import { prepareStandKeys } from "../foot-support/prepareStandKeys";
import { STAND_SETTLE } from "../locomotion/STAND_SETTLE";
import { isStanding } from "./prepare-floor-entry-reference/isStanding";
import { referenceFrom } from "./prepare-floor-entry-reference/referenceFrom";
import { readFloorEntryPosture } from "./readFloorEntryPosture";

/**
 * Where a floor law starts: entered standing, the stance it stands in;
 * entered kneeling or crouched, an upright stance over the entry for its
 * geometry and the displayed entry for its way down.
 * Parameter context: The action's context.
 * Parameter action: The law's name, for the refusal.
 * Parameter over: What the stance off the feet stands over.
 * Returns: The start.
 * `base` for a base the law has no way down from
 * (`standing`).
 */
export function prepareFloorEntryReference(
  context: IAutoMovieMotionHumanActionContext,
  action: string,
  over: "hips" | "feet",
): IAutoMovieResult<IFloorEntryStart, IAutoMovieMotionError, null> {
  const base: ReturnType<typeof isStanding> = isStanding(context, action);
  if (!base.success) return base;
  if (base.value) {
    const key: ReturnType<typeof prepareStandKeys> = prepareStandKeys(context, STAND_SETTLE);
    return key.success ? { ...key, value: { standing: key.value.entry(), entered: null } } : key;
  }
  const entered: IAutoMovieMotionHumanPosture = readFloorEntryPosture(context);
  return { success: true, value: { standing: referenceFrom(context, over, entered), entered } };
}
