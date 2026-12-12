import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ILineupFlight as IPrepareHumanFlightDiveLineupLineupFlight } from "./ILineupFlight";
import type { PlaceLineup as PrepareHumanFlightDiveLineupPlaceLineup } from "./PlaceLineup";
import { prepareHipOffset } from "./prepareHipOffset";
import { prepareLineupReader } from "./prepareLineupReader";

/** Prepare the dry line-up from a measured takeoff and a marker envelope. */
export function prepareHumanFlightMeasuredLineup(
  body: IAutoMovieMotionHumanBody,
  flight: IPrepareHumanFlightDiveLineupLineupFlight,
  certify: (hips: IAutoMovieVector3, time: number) => IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined,
): PrepareHumanFlightDiveLineupPlaceLineup {
  return prepareLineupReader(
    flight,
    prepareHipOffset(body).pose,
    undefined,
    certify,
  );
}
