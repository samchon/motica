import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
} from "../../authoring/index";
import type { AutoMovieMotionHumanSeatedTransitions } from "../../everyday/AutoMovieMotionHumanSeatedTransitions";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { RISE_CUTS } from "./RISE_CUTS";
import type { SeatCue } from "./SeatCue";
import { seatPhases } from "./seatPhases";

/**
 * Rise from a stationary seat onto the grounded feet.
 */
export function seatedTransitionsRise(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanSeatedTransitions.IRise>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { seatOff, standing, seconds, push }: AutoMovieMotionHumanSeatedTransitions.IRise = context.params;
  const clock: ReturnType<typeof seatPhases<"standing">> =
    seatPhases(context, seatOff, "standing", standing, seconds);
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<SeatCue<"standing">> = clock.value;
  const rising: ReturnType<typeof AutoMovieMotionHumanBase.standUp> = AutoMovieMotionHumanBase.standUp(context, {
    phases,
    times: { seatOff: "seatOff", standing: "standing" },
    ...(push === undefined ? {} : { push }),
  });
  if (!rising.success) return withContactWarnings(rising, clock);
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: rising.value,
    parts: [],
    family: "rise",
    decisive: "standing",
    interrupts: RISE_CUTS,
  }), clock, rising);
}
