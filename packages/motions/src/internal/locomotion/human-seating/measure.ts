import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { readMotionManner } from "../../phase-clock/readMotionManner";
import { ratio as seatedRatio } from "../../seated-placement/seated-2/ratio";
import { descent as seatedTrajectoryDescent } from "../../seated-placement/seated-trajectory/descent";
import { ACROSS as HUMAN_SEATING_ACROSS } from "./ACROSS";
import { CONTACT as HUMAN_SEATING_CONTACT } from "./CONTACT";
import { CROSS as HUMAN_SEATING_CROSS } from "./CROSS";
import { seatFloor as humanSeatingSeatFloor } from "./seatFloor";

/** Natural low-seat timing from the support height and performer. */
export function measure(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IMeasureSit,
): IAutoMovieResult<IAutoMovieMotionHumanBase.ISitMeasure, IAutoMovieMotionError, null> {
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(context, props.manner);
  if (!manner.success) return manner;
  const floor: number = humanSeatingSeatFloor(context);
  const ratio: number = seatedRatio(context.body, props.seat, floor);
  return {
    ...manner,
    value: {
      descent:
        seatedTrajectoryDescent(ratio) *
        manner.value.tempo,
      contact: HUMAN_SEATING_CONTACT,
      across: HUMAN_SEATING_ACROSS,
      cross: HUMAN_SEATING_CROSS,
    },
  };
}
