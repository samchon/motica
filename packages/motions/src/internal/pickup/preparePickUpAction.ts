import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPickUp,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { PICKUP_CUTS } from "./PICKUP_CUTS";

/** Prepare the displayed pickup with its custody and interruption rules. */
export function preparePickUpAction(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPickUp.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const pickup: ReturnType<typeof AutoMovieMotionHumanGrip.preparePickUp> = AutoMovieMotionHumanGrip.preparePickUp(context);
  if (!pickup.success) return pickup;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    ...pickup.value,
    family: "pickUp",
    interrupts: PICKUP_CUTS,
    overlay: true,
  });
  return pickup.warnings === undefined
    ? prepared
    : { ...prepared, warnings: [...pickup.warnings, ...(prepared.warnings ?? [])] };
}
