import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { admitExpectedHumanBase } from "../entry-support/expectHumanBase";
import { prepareBaseLap } from "../lap-support/prepareBaseLap";

/**
 * Sit on a seated partner's lap: the seat bones lowered onto the partner's
 * thighs (the place `lap` on the partner), the feet planted beside the
 * partner's, settled at `times.seated`. Place the named instants at the
 * fitted seconds so the bilateral material fit stays on the partner's clock.
 */
export function baseLap<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ILap<Instant>,
): ReturnType<typeof prepareBaseLap<Instant>> {
  const entered = admitExpectedHumanBase(context, "standing");
  if (!entered.success) return entered;
  return prepareBaseLap(context, props);
}
