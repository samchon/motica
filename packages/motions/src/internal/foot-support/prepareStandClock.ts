import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { STAND_SETTLE } from "../locomotion/STAND_SETTLE";
import type { IHumanStandSettle } from "./IHumanStandSettle";
import { prepareRequireStandFloor } from "./prepareRequireStandFloor";
import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

/**
 * Fit the settle inside the hold and admit the entry against that time.
 */
export function prepareStandClock(
  context: IAutoMovieMotionHumanActionContext,
  stand: Pick<IHumanStandSettle, "from" | "middle">,
): (duration: number) => IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const admit: ReturnType<typeof prepareRequireStandFloor> =
    prepareRequireStandFloor(context, stand);
  return (duration: number): IAutoMovieResult<number, IAutoMovieMotionError, null> => {
    if (!(duration > 0))
      return createHumanRangeRefusal("hold", duration, {
        kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
      }, (finding: IHumanMotionAbortProps): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> =>
        humanValidationFailure(context, [finding]));
    const settle: number = Math.min(STAND_SETTLE, duration);
    const floor: ReturnType<typeof admit> = admit(settle);
    return floor.success ? { ...floor, value: settle } : floor;
  };
}
