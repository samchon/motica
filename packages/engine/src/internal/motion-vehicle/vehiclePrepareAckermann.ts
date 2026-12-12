import type {
  IAutoMovieMotionVehicle,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieEngineMotionVehicle } from "../../motion/AutoMovieEngineMotionVehicle";
import { readAckermannSteer } from "./readAckermannSteer";
import { readVehicleRadiusError } from "./readVehicleRadiusError";

/**
 * Steer a four-wheeled vehicle's front wheels so its trajectory point follows a
 * path of the given curvature at low speed, with no tyre slip.
 */
export function vehiclePrepareAckermann(
  props: Pick<
    IAutoMovieMotionVehicle.IAckermann,
    "wheelbase" | "track" | "rear"
  >,
): (
  path: Pick<IAutoMovieMotionVehicle.IAckermann, "curvature" | "reverse">,
) => IAutoMovieResult.ISuccess<IAutoMovieMotionVehicle.ISteer, AutoMovieEngineMotionVehicle.IRadiusError> | IAutoMovieResult.IFailure<null, AutoMovieEngineMotionVehicle.IRadiusError> {
  const { wheelbase, rear } = props;
  const halfTrack: number = props.track / 2;
  return ({
    curvature,
    reverse,
  }: Pick<
    IAutoMovieMotionVehicle.IAckermann,
    "curvature" | "reverse"
  >): IAutoMovieResult.ISuccess<IAutoMovieMotionVehicle.ISteer, AutoMovieEngineMotionVehicle.IRadiusError> | IAutoMovieResult.IFailure<null, AutoMovieEngineMotionVehicle.IRadiusError> => {
    const turn: number = reverse === true ? -curvature : curvature;
    const bend: number = Math.abs(turn);
    const offset: number = rear * bend;
    if (offset > 1)
      return {
        success: false,
        value: null,
        errors: [readVehicleRadiusError(rear, curvature)],
      };
    // The rear axle's radius times |κ|, formed as a product of factors so it
    // keeps its digits near a straight.
    const adjacent: number = Math.sqrt((1 - offset) * (1 + offset));
    return {
      success: true,
      value: readAckermannSteer(wheelbase, halfTrack, turn, bend, adjacent),
    };
  };
}
