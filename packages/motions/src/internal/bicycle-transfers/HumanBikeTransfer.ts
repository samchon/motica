import type {
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanBikeTransfer,
} from "@automovie/interface";

import { planHumanBikeTransfer } from "./HumanBikeTransfer-operations/planHumanBikeTransfer";

/**
 * Enter or leave the same stopped bicycle at a race boundary, using the
 * high-seat transfer and its displayed floor contacts. World Triathlon
 * Competition Rules §7.1(h,j) require a complete ground foot contact past the
 * mount line and short of the dismount line. This law checks the sole geometry
 * against a plane in the trajectory frame and emits that event. See
 * https://www.triathlonmanitoba.ca/wp-content/uploads/World-Triathlon_Competition-Rules_20260429.pdf
 * .
 *
 * The scenic bicycle is authored independently while stopped or wheeled. Rack
 * and helmet choreography are separate equipment actions.
 */
export const HumanBikeTransfer = {
  name: "bikeTransfer",
  interrupts: {},
  yields: [],
  plan: planHumanBikeTransfer,
} satisfies Omit<IAutoMovieMotionHumanActionLaw<IAutoMovieMotionHumanBikeTransfer>, "plan"> &
  Record<"plan", typeof planHumanBikeTransfer>;
