import type {
  IAutoMovieEntity,
  IAutoMovieMotionVehicleDrive,
} from "@automovie/interface";

import type { VehicleDriveRefusal } from "../refuseVehicleDrive";

import type { IVehicleRole } from "./IVehicleRole";

/*
 * The refusals a vehicle's ride owes before it is planned, each in the
 * trajectory's failure shape so an author fixes a ride and a trajectory the same way.
 */
/**
 * Every link the sheet names that the rig lacks, or that names a joint
 * of the wrong type for its role.
 */
export function admitVehicleLinks<Link extends string>(
  entity: IAutoMovieEntity<Link>,
  roles: readonly IVehicleRole<Link>[],
): VehicleDriveRefusal | null {
  const joints = new Map(entity.rig.bones.map(({ bone, joint }) => [bone, joint.type]));
  const errors: IAutoMovieMotionVehicleDrive.IError[] = [];
  for (const role of roles) {
    const type: string | undefined = joints.get(role.link);
    if (type !== undefined && role.types.includes(type)) continue;
    const kinds: string = role.types.join(" or ");
    errors.push({
      domain: "constraint",
      kind: "type",
      severity: "error",
      path: `$input.${role.field}`,
      value: role.link,
      feasible: null,
      reason:
        type === undefined
          ? `the vehicle's rig has no link ${role.link}`
          : `the link ${role.link} has joint type ${type}`,
      expected: `A ${kinds} link of the vehicle's rig.`,
      fix: `name a ${kinds} link of the vehicle's rig`,
    });
  }
  return errors.length === 0 ? null : { success: false, value: null, errors };
}
