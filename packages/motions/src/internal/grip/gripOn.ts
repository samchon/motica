import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
} from "@automovie/interface";

import { planGrip } from "./planGrip";

/**
 * A hand that reaches a site, closes on it at `at`, moves the held prop
 * through `stages`, and opens at `release`: a cup picked up, a door handle
 * taken, a partner's hand shaken, one's own wrist clasped.
 */
export function gripOn<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.IOn<Instant>,
): ReturnType<typeof planGrip<Instant>> {
  return planGrip(context, props, false);
}
