import { AutoMovieEngineMotionGroundFit } from "@automovie/engine";
import type {
  IAutoMovieMotionGround,
  IAutoMovieMotionGroundFit,
  IAutoMovieMotionTrajectory,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { VehicleDriveRefusal } from "../refuseVehicleDrive";

import type { ISupport } from "./ISupport";
import type { VehicleFittedRide } from "./VehicleFittedRide";

/**
 * Probe the fixed support points once and fit them to the surface at each time.
 * A strut uses the ordered residual pass, including heights at earlier contacts.
 */
export function readVehicleFittedRide(
  surface: (t: number) => IAutoMovieMotionGround,
  trajectory: IAutoMovieMotionTrajectory.IPlan,
  contacts: readonly IAutoMovieVector3[],
  result: "placement" | "residuals",
): VehicleFittedRide | VehicleDriveRefusal {
  const fit:
    | ReturnType<typeof AutoMovieEngineMotionGroundFit.prepareFit>
    | ReturnType<typeof AutoMovieEngineMotionGroundFit.preparePlacement> =
    result === "residuals"
      ? AutoMovieEngineMotionGroundFit.prepareFit({ contacts })
      : AutoMovieEngineMotionGroundFit.preparePlacement({ contacts });
  function at(
    state: IAutoMovieMotionTrajectory.IState,
    t: number,
  ): IAutoMovieMotionGroundFit.IResult<ISupport> {
    return fit(state.placement, surface(t));
  }
  const start: number = trajectory.knots[0]!;
  const probe: ReturnType<typeof at> = at(trajectory.at(start), start);
  if (!probe.success)
    return {
      success: false,
      value: null,
      errors: probe.errors.map((error) => ({
        ...error,
        path: error.path.replace(/^\$input\.contacts/, "$input.vehicle.samples"),
        location: { ...error.location, filmTime: start },
        feasible: null,
      })),
    };
  // The probe admits the support layout. Keep the surface's authored clock for later poses.
  return (
    state: IAutoMovieMotionTrajectory.IState,
    t: number,
  ): ISupport => {
    const shown: ReturnType<typeof at> = at(state, t);
    if (!shown.success) throw new Error(shown.errors.map(({ path, reason }) => `${path}: ${reason}`).join(". "));
    return shown.value;
  };
}
