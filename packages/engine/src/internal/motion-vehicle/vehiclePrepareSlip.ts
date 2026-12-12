import type {
  IAutoMovieMotionVehicle,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieEngineMotionVehicle } from "../../motion/AutoMovieEngineMotionVehicle";
import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";
import { DEG2RAD as DEGREE } from "../rotation/quaternion/DEG2RAD";
import { readAckermannSteer } from "./readAckermannSteer";
import { readVehicleRadiusError } from "./readVehicleRadiusError";

/**
 * Reads the steer and wheel speeds of a car drifting or skidding at a stated
 * angle to its path.
 */
export function vehiclePrepareSlip(
  vehicle: Pick<
    AutoMovieEngineMotionVehicle.ISlip,
    "wheelbase" | "track" | "rear" | "front" | "friction" | "peak"
  >,
): (
  path: Omit<
    AutoMovieEngineMotionVehicle.ISlip,
    "wheelbase" | "track" | "rear" | "front" | "friction" | "peak"
  >,
) => IAutoMovieResult.ISuccess<AutoMovieEngineMotionVehicle.ISlipResult, AutoMovieEngineMotionVehicle.ISlipError> | IAutoMovieResult.IFailure<null, AutoMovieEngineMotionVehicle.ISlipError> {
  const grip: number = vehicle.friction * STANDARD_GRAVITY;
  const halfTrack: number = vehicle.track / 2;
  const { wheelbase, rear, front, peak } = vehicle;
  const rearToMass: number = wheelbase - front;
  return (
    path: Omit<
      AutoMovieEngineMotionVehicle.ISlip,
      "wheelbase" | "track" | "rear" | "front" | "friction" | "peak"
    >,
  ): IAutoMovieResult.ISuccess<AutoMovieEngineMotionVehicle.ISlipResult, AutoMovieEngineMotionVehicle.ISlipError> | IAutoMovieResult.IFailure<null, AutoMovieEngineMotionVehicle.ISlipError> => {
    const { curvature, reverse } = path;
    const turn: number = reverse === true ? -curvature : curvature;
    const bend: number = Math.abs(turn);
    const offset: number = rear * bend;
    const errors: AutoMovieEngineMotionVehicle.ISlipError[] = [];
    if (offset > 1) errors.push(readVehicleRadiusError(rear, curvature));
    const longitudinal: number = Math.abs(path.acceleration);
    const lateral: number = path.speed * path.speed * bend;
    const demand: number = Math.hypot(longitudinal, lateral);
    if (demand > grip)
      errors.push({
        domain: "constraint",
        kind: "physics",
        severity: "error",
        cause: "friction",
        path: "$input.speed",
        value: path.speed,
        expected: `A combined acceleration no greater than ${grip} m/s².`,
        reason:
          longitudinal > grip
            ? `The longitudinal acceleration alone requires ${longitudinal} m/s² of grip.`
            : `The speed and acceleration together require ${demand} m/s² of grip.`,
        feasible:
          longitudinal > grip
            ? null
            : {
                kind: "range",
                minimum: 0,
                maximum: Math.sqrt(
                  Math.sqrt((grip - longitudinal) * (grip + longitudinal)) /
                    bend,
                ),
                unit: "m/s",
              },
        fix:
          longitudinal > grip
            ? "reduce the longitudinal acceleration"
            : "lower the speed on the bend",
      });
    if (offset > 1) return { success: false, value: null, errors };
    const forward: number = Math.sqrt((1 - offset) * (1 + offset));
    const side: number = rearToMass * turn;
    const angleDegrees: number = path.angle;
    if (angleDegrees !== 0) {
      const massHeading: number = Math.atan2(side, forward) / DEGREE;
      if (Math.abs(angleDegrees - massHeading) >= 90)
        errors.push({
          domain: "constraint",
          kind: "range",
          severity: "error",
          cause: "angle",
          path: "$input.angle",
          value: angleDegrees,
          expected: "A positive longitudinal component of the axle velocity.",
          reason: `The slide angle must be less than 90 degrees from the ${massHeading}-degree mass velocity heading.`,
          feasible: {
            kind: "range",
            minimum: massHeading - 90,
            maximum: massHeading + 90,
            unit: "deg",
            open: "both",
          },
          fix: "keep the longitudinal component of the axle velocity positive",
        });
    }
    if (errors.length !== 0) return { success: false, value: null, errors };
    // Rotate the mass centre's velocity into the yawed chassis frame.
    // Rigid-body point velocities then give each axle's contact direction.
    const angle: number = angleDegrees * DEGREE;
    const cos: number = Math.cos(angle);
    const sin: number = Math.sin(angle);
    const z: number = forward * cos + side * sin;
    const x: number = side * cos - forward * sin;
    const rearSide: number = x - side;
    const rearSlip: number = Math.atan2(rearSide, z) / DEGREE;
    let steer: IAutoMovieMotionVehicle.ISteer;
    if (angleDegrees === 0)
      steer = readAckermannSteer(wheelbase, halfTrack, turn, bend, forward);
    else {
      const frontSide: number = x + front * turn;
      const half: number = halfTrack * turn;
      steer = {
        mean: Math.atan2(frontSide, z) / DEGREE,
        left: Math.atan2(frontSide, z - half) / DEGREE,
        right: Math.atan2(frontSide, z + half) / DEGREE,
        radius: turn === 0 ? Infinity : Math.hypot(z, rearSide) / bend,
      };
    }
    return {
      success: true,
      value: {
        steer,
        front: 0,
        rear: rearSlip,
        wheel: path.handbrake ? 0 : (reverse ? -1 : 1) * path.speed * z,
        held: Math.abs(rearSlip) <= peak && !(path.handbrake && lateral > 0),
      },
    };
  };
}
