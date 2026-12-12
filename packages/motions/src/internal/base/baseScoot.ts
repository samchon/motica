import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareSeatTransitionPart } from "../action-preparation/prepareSeatTransitionPart";
import { admitSeatTransitionTimes } from "../assisted-transitions/seat/admitSeatTransitionTimes";
import { admitStationarySeat } from "../assisted-transitions/seat/admitStationarySeat";
import { admitExpectedHumanBase } from "../entry-support/expectHumanBase";
import { plan as shiftPlan } from "../foot-support/shift/plan";

/**
 * Slide along a fixed seat with both feet planted and the palms on the thighs.
 */
export function baseScoot<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IScoot<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const entry: ReturnType<typeof admitExpectedHumanBase> = admitExpectedHumanBase(context, "seated");
  if (!entry.success) return entry;
  const { phases, times, side = "right" } = props;
  const seatOff: number = phases.time(times.seatOff);
  const seatContact: number = phases.time(times.seatContact);
  const timed = admitSeatTransitionTimes(seatOff, seatContact, phases.end);
  if (!timed.success) return timed;
  const supports = admitStationarySeat(context, phases.end);
  if (!supports.success) return supports;
  const planned = shiftPlan({
    ...context,
    params: { by: side === "left" ? props.by : -props.by, hold: 0 },
  });
  if (!planned.success) return planned;
  const shifted = planned.value;
  if (shifted.end > phases.end) {
    const extended = admitStationarySeat(context, shifted.end);
    if (!extended.success) return extended;
  }
  const transition: ReturnType<typeof prepareSeatTransitionPart> = prepareSeatTransitionPart(
    context,
    shifted,
    [
      { name: "seatOff", time: seatOff },
      { name: "seatContact", time: seatContact },
    ],
    phases.end,
  );
  return withContactWarnings(transition, planned);
}
