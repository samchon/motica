import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPickUp,
  IAutoMovieMotionHumanPreparedCuts,
} from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { preparePickUpAction } from "./preparePickUpAction";

/** Keep the pickup grip available as soon as the carrier grasp closes. */
export function prepareTakeFromCarrierAction(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPickUp.IParams>,
): ReturnType<typeof preparePickUpAction> {
  const pickup: ReturnType<typeof preparePickUpAction> = preparePickUpAction(context);
  return pickup.success
    ? { ...pickup, value: { ...pickup.value, interrupts: CARRIER_PICKUP_CUTS } }
    : pickup;
}

const CARRIER_PICKUP_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      {
        target: "stand",
        window: { start: 0, end: "gripClosed" },
        blend: "deliberate",
      },
      {
        target: "stand",
        window: { start: "gripClosed", end: 1 },
        blend: "deliberate",
        keep: ["grip"],
      },
      {
        target: "takeFromCarrier",
        window: { start: "gripClosed", end: 1 },
        blend: "deliberate",
        keep: ["grip"],
      },
      {
        target: "walk",
        window: { start: "lifted", end: 1 },
        blend: "deliberate",
        keep: ["grip"],
      },
    ],
  });
