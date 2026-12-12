import type {
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanRide,
} from "@automovie/interface";

import { prepareHumanRideSeatedRide } from "./humanRideRide-operations/prepareHumanRideSeatedRide";

/**
 * Ride a moving support, seated on it.
 */
export const humanRideRide = {
  name: "ride",
  interrupts: {
    any: [{ window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 }],
  },
  yields: ["head", "leftHand", "rightHand", "leftArm", "rightArm", "trunkTurn"],
  plan: prepareHumanRideSeatedRide,
} satisfies Omit<IAutoMovieMotionHumanActionLaw<IAutoMovieMotionHumanRide.IParams>, "plan"> & {
  plan: typeof prepareHumanRideSeatedRide;
};
