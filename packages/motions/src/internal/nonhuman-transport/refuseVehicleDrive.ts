import type { IAutoMovieErrorRange, IAutoMovieMotionVehicleDrive, IAutoMovieResult } from "@automovie/interface";

/** Validation failure of vehicle authoring, shared by its preparation stages. */
export type VehicleDriveRefusal =
  IAutoMovieResult.IFailure<null, IAutoMovieMotionVehicleDrive.IError>;

/**
 * A drive refusal at an authored field, with no feasible range.
 *
 * @param axis The field that breaks its condition.
 * @param value The field's value.
 * @param reason Why the vehicle cannot make the ride.
 * @param fix How to author the field instead; absent, the reason states it.
 */
export function refuseVehicleDrive(
  axis: string,
  value: unknown,
  reason: string,
  fix: string = reason,
): VehicleDriveRefusal {
  return refuseVehicleDriveError({ axis, value, feasible: null, reason, fix });
}

/** Return the located vehicle constraint and its repair range. */
export function refuseVehicleDriveError(props: {
  axis: string;
  value: unknown;
  feasible: IAutoMovieErrorRange | null;
  reason: string;
  fix: string;
}): VehicleDriveRefusal {
  const { axis, value, feasible, reason, fix } = props;
  return {
    success: false,
    value: null,
    errors: [{
      domain: "constraint",
      kind: feasible === null ? "physics" : "range",
      severity: "error",
      path: `$input.${axis}`,
      value,
      reason,
      expected: fix,
      fix,
      feasible,
    }],
  };
}
