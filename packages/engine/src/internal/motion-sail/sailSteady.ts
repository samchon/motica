import type {
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineMotionSail } from "../../motion/AutoMovieEngineMotionSail";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { DEG2RAD as RAD } from "../rotation/quaternion/DEG2RAD";
import { refused } from "./refused";

/**
 * Solves the speed, leeway and heel a hull settles at on one heading.
 */
export function sailSteady(
  props: AutoMovieEngineMotionSail.ISail,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionSail.ISteady, never>
  | IKernelRefusal<AutoMovieEngineMotionSail.RefusalKind> {
  const { hull, wind, sails, heading, density = 1000 } = props;
  for (const [axis, value] of Object.entries(hull))
    if (axis === "vanishing" ? value < 0 : value <= 0)
      return refused("size", "hull." + axis, value);
  if (hull.vanishing > 180)
    return refused("size", "hull.vanishing", hull.vanishing);
  if (density <= 0) return refused("size", "density", density);
  if (!sails.length) return refused("size", "sails", 0);
  const yaw = heading * RAD;
  const forward = Math.sin(yaw) * wind.x + Math.cos(yaw) * wind.z;
  const across = Math.cos(yaw) * wind.x - Math.sin(yaw) * wind.z;
  const angle =
    forward === 0 && across === 0 ? 0 : Math.atan2(Math.abs(across), -forward);
  let area = 0;
  let moment = 0;
  let minLuff = 180;
  for (const [i, sail] of sails.entries()) {
    const luff = sail.luff ?? 25;
    if (sail.area <= 0 || sail.height <= 0 || luff < 0 || luff > 180)
      return refused(
        "size",
        "sails[" + i + "]",
        sail.area <= 0 ? sail.area : sail.height <= 0 ? sail.height : luff,
      );
    minLuff = Math.min(minLuff, luff);
    if (angle >= luff * RAD) {
      area += sail.area;
      moment += sail.area * (sail.height + hull.depth);
    }
  }
  if (!area && (forward || across)) {
    const upwind = Math.atan2(-wind.x, -wind.z) / RAD;
    return {
      ...refused("luff", "heading", heading),
      feasible: {
        type: "range",
        minimum: upwind + minLuff,
        maximum: upwind + 360 - minLuff,
        unit: "degrees",
      },
    };
  }
  const normalAhead = Math.sin(angle / 2);
  const normalAcross = (across < 0 ? -1 : 1) * Math.cos(angle / 2);
  const drive = Math.sqrt(
    (1.225 * area * normalAhead) / (density * 0.008 * hull.wetted),
  );
  const slip =
    Math.sign(normalAcross) *
    Math.sqrt(
      (1.225 * area * Math.abs(normalAcross)) / (density * hull.keel),
    );
  const pressureSpeed =
    Math.max(0, forward * normalAhead + across * normalAcross) /
    (1 + drive * normalAhead + slip * normalAcross);
  const speed = drive * pressureSpeed;
  const drift = slip * pressureSpeed;
  const pressure = 0.5 * 1.225 * pressureSpeed ** 2;
  const heel =
    Math.atan2(
      -pressure * normalAcross * moment,
      hull.mass * 9.81 * hull.metacentre,
    ) / RAD;
  if (Math.abs(heel) > hull.vanishing)
    return refused("capsize", "sails", Math.abs(heel));
  const world = (ahead: number, left: number): IAutoMovieVector3 => ({
    x: ahead * Math.sin(yaw) + left * Math.cos(yaw),
    y: 0,
    z: ahead * Math.cos(yaw) - left * Math.sin(yaw),
  });
  const velocity = world(speed, drift);
  return {
    success: true,
    value: {
      speed,
      leeway: Math.atan2(drift, speed) / RAD,
      heel,
      boom: ((across < 0 ? -1 : 1) * angle) / (2 * RAD),
      apparent: { x: wind.x - velocity.x, y: wind.y, z: wind.z - velocity.z },
      force: world(
        pressure * area * normalAhead,
        pressure * area * normalAcross,
      ),
      tack: across < 0 ? "starboard" : "port",
    },
  };
}
