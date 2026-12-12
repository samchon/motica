import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanPhases,
} from "../../authoring/index";
import type { AutoMovieMotionHumanVehicleRiding } from "../../carrier/AutoMovieMotionHumanVehicleRiding";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { plants } from "./plants";

/**
 * Carry a seated unicyclist on its saddle, with both balls of the feet on
 * the live pedals. The cycle and its balance come from the authored carrier.
 */
export function vehicleRidingUnicycle(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanVehicleRiding.IUnicycle>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { duration, pedals, ...seat }: AutoMovieMotionHumanVehicleRiding.IUnicycle = context.params;
  const seated: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["seated"]);
  if (!seated.success) return seated;
  const timed: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("duration", duration, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!timed.success) return timed;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"pedal">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "pedal",
        length: timed.value,
        fixed: true,
      },
    ],
  });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const support: ReturnType<typeof AutoMovieMotionHumanBase.ride> = AutoMovieMotionHumanBase.ride(context, {
    ...seat,
    phases,
    posture: "seat",
  });
  return prepareHumanSupportedAction(context, phases, support, (base) => {
    const riding: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [base]);
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: plants(riding, phases, pedals, "ball"),
      decisive: "pedal",
    });
  });
}
