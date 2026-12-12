import type { IAutoMovieMotionError, IAutoMovieMotionHumanFlight, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { JUMP_PUSH_DESCENT } from "../jump/JUMP_PUSH_DESCENT";
import { JUMP_PUSH_SPEED_LIMIT } from "../jump/JUMP_PUSH_SPEED_LIMIT";
import { positive } from "./positive";

/** Share the airborne advance with the measured horizontal push distance. */
export function flightVelocityFromPush(
  flight: IAutoMovieMotionHumanFlight.ISolved,
  seconds: number,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const duration = positive("push", seconds, "s");
  if (!duration.success) return duration;
  const propulsion: number = seconds - seconds * JUMP_PUSH_DESCENT;
  const travel: number = flight.duration + propulsion / JUMP_PUSH_SPEED_LIMIT;
  const scale: number = flight.duration / travel;
  const value: IAutoMovieVector3 = {
    x: flight.velocity.x * scale,
    y: flight.velocity.y,
    z: flight.velocity.z * scale,
  };
  return { success: true, value };
}
