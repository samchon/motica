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

/**
 * Ride a moving elephant astride, with the seat and both thighs carried at
 * the declared site. Enter in the supported pose that will ride the animal.
 */
export function vehicleRidingRideElephant(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanVehicleRiding.ISeatRide>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { duration, ...seat }: AutoMovieMotionHumanVehicleRiding.ISeatRide = context.params;
  const seated: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["seated"]);
  if (!seated.success) return seated;
  const timed: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("duration", duration, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!timed.success) return timed;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"riding">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "riding",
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
    posture: "astride",
  });
  return prepareHumanSupportedAction(context, phases, support, (base) => AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [],
    decisive: "riding",
  }));
}
