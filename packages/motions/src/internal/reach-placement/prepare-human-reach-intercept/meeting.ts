import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanIntercept,
} from "@automovie/interface";

import { HUMAN_INTERCEPT_ZERO as ZERO } from "../HUMAN_INTERCEPT_ZERO";
import type { ICandidate } from "./ICandidate";
import type { IFlight } from "./IFlight";
import { VELOCITY_STEP } from "./VELOCITY_STEP";

export function meeting(
  flight: IFlight,
  met: ICandidate,
  defaults: readonly IAutoMovieMotionHumanDefault.IUse[],
): IAutoMovieMotionHumanIntercept.IIntercept {
  const before: number = Math.max(flight.start, met.time - VELOCITY_STEP);
  const after: number = Math.min(flight.end, met.time + VELOCITY_STEP);
  return {
    time: met.time,
    point: met.point,
    side: met.arm.side,
    velocity:
      after > before
        ? AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.subtract(
              after === met.time ? met.point : flight.point(after),
              before === met.time ? met.point : flight.point(before),
            ),
            1 / (after - before),
          )
        : ZERO,
    reach: met.reading.travel,
    width: flight.width,
    defaults,
    variations: met.reading.uses,
  };
}
