import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { floor as humanSupportFrameFloor } from "../carrier-support/human-support-frame/floor";
import { riseSeatOff } from "../floor-support/recovery/riseSeatOff";
import { readMotionManner } from "../phase-clock/readMotionManner";
import { descent as seatedTrajectoryDescent } from "../seated-placement/seated-trajectory/descent";
import { RATIO as SEATED_RATIO } from "../seated-placement/seated/RATIO";
import { popliteal as seatedPopliteal } from "../seated-placement/seated/popliteal";
import { prepareSocket as seatedPrepareSocket } from "../seated-placement/seated/prepareSocket";

/**
 * Read how long standing up from a seat takes for this body.
 */
export function baseMeasureRise(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IMeasureManner,
): IAutoMovieResult<IAutoMovieMotionHumanBase.IRiseMeasure, IAutoMovieMotionError, null> {
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(context, props.manner);
  if (!manner.success) return manner;
  const { body, entry } = context;
  const ratio: number =
    entry.base.kind === "seated"
      ? (seatedPrepareSocket(body)(entry.posture).y -
          humanSupportFrameFloor(body, entry)) /
        seatedPopliteal(body)
      : 1;
  const duration: number = seatedTrajectoryDescent(
    Math.min(ratio, SEATED_RATIO[1]),
  );
  return {
    ...manner,
    value: {
      rise: duration * manner.value.tempo,
      seatOff: riseSeatOff(1),
    },
  };
}
