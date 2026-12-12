import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanSit,
  IAutoMovieResult,
} from "@automovie/interface";

import { preparePaceHumanMotion } from "../action-placement/preparePaceHumanMotion";
import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { prepare as humanSeatingPrepare } from "../locomotion/human-seating/prepare";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Prepare the seat transition and its contact clock for the entered body.
 */
export function basePrepareSeating(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanSit.IParams,
  timing: (IAutoMovieMotionHumanBase.ISeatClock) | undefined,
): IAutoMovieResult<IAutoMovieMotionHumanBase.IPreparedSeating, IAutoMovieMotionError, IAutoMovieMotionHumanBase.ISeatingPrefix | null> {
  function prepare(
    entered: IAutoMovieMotionHumanActionContext,
  ): ReturnType<typeof humanSeatingPrepare> {
    return humanSeatingPrepare({ ...entered, params: props }, timing);
  }
  const { context: paced, motion: planned } =
    timing === undefined && context.handover === undefined
      ? preparePaceHumanMotion(prepare)(context)
      : { context, motion: prepare(context) };
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(planned, paced);
  if (placed.value === null) return noHumanMotionValue(placed);
  const motion: IHumanPlan = placed.value;
  const prefix: IAutoMovieMotionHumanBase.ISeatingPrefix = {
    end: motion.end,
    part: prepareHumanPlan(motion),
    read: motion.posture,
  };
  if (!placed.success) return { ...placed, value: prefix };
  function eventTime(name: string): number {
    // Both seating routes declare these instants on the same body and clock.
    return (
      motion.events.find((event): boolean => event.name === name)!.time
    );
  }
  const value: IAutoMovieMotionHumanBase.IPreparedSeating = {
    ...prefix,
    times: {
      commit: eventTime("commit"),
      contact: eventTime("seatContact"),
      seated: eventTime("seated"),
      end: motion.end,
    },
    ...(motion.decisive === undefined ? {} : { decisive: motion.decisive }),
  };
  return { ...placed, value };
}
