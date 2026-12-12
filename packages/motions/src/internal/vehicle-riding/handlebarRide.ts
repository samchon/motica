import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
} from "../../authoring/index";
import type { AutoMovieMotionHumanVehicleRiding } from "../../carrier/AutoMovieMotionHumanVehicleRiding";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { approachClock } from "./approachClock";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { gripPair } from "./gripPair";
import { plants } from "./plants";

/** Compose the vehicle's bank, two footrests and two handgrips. */
export function handlebarRide(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanVehicleRiding.IHandlebarRide>,
  posture: "astride" | "seat",
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { approach, duration, site, feet, grips }: AutoMovieMotionHumanVehicleRiding.IHandlebarRide = context.params;
  const entered: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["seated"]);
  if (!entered.success) return entered;
  for (const side of ["left", "right"] as const) {
    const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: `grips.${side}` });
    if (!free.success) return free;
  }
  const clock: ReturnType<typeof approachClock<"barsHeld">> = approachClock(context, approach, duration, "barsHeld");
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const support: ReturnType<typeof AutoMovieMotionHumanBase.ride> = AutoMovieMotionHumanBase.ride(context, {
    phases,
    site,
    posture,
    share: 0,
    ...(posture === "astride" ? { feet } : {}),
  });
  return prepareHumanSupportedAction(context, phases, withContactWarnings(support, clock), (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
    const riding: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [base]);
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [
        ...(posture === "seat" ? plants(riding, phases, feet, "sole") : []),
        ...gripPair(riding, phases, grips, "barsHeld", base),
      ],
      decisive: "barsHeld",
    });
  });
}
