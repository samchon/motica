import type {
  IAutoMovieMotion,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../../math/AutoMovieEngineVector3";
import { refuseTrajectory } from "../../motion-path/timing/refuseTrajectory";
import { MOTION_ROOT_WORLD_UP } from "./MOTION_ROOT_WORLD_UP";
import { prepareTravelMotion } from "./prepareTravelMotion";
import { scaleMotionClipTime } from "./scaleMotionClipTime";

const POSITIVE_RANGE = {
  kind: "range", minimum: 0, maximum: null, open: "minimum",
} as const;

/** Choose whole gait cycles and land at the requested travel distance. */
export function prepareLocomoteMotion(
  id: string,
  gait: IAutoMovieMotion,
  distance: number,
  speed: number,
  direction: IAutoMovieVector3,
  faceTravel: boolean = false,
): ReturnType<typeof prepareTravelMotion> {
  if (distance <= 0)
    return refuseTrajectory(
      "distance", distance, "Locomotion distance must be positive.",
      "Request a positive distance in metres.", { ...POSITIVE_RANGE, unit: "m" },
    );
  if (speed <= 0)
    return refuseTrajectory(
      "speed", speed, "Locomotion speed must be positive.",
      "Request a positive speed in metres per second.", { ...POSITIVE_RANGE, unit: "m/s" },
    );
  if (gait.duration <= 0)
    return refuseTrajectory(
      "gait.duration", gait.duration, "Locomotion gait duration must be positive.",
      "Use a gait clip with a positive duration.", { ...POSITIVE_RANGE, unit: "s" },
    );
  const directionLength: number = AutoMovieEngineVector3.length(direction);
  if (directionLength === 0)
    return refuseTrajectory(
      "direction", direction, "Locomotion direction must be nonzero.",
      "Supply a travel vector with at least one nonzero component.",
    );

  const quantized: number = distance / (speed * gait.duration);
  const cycles: number = Math.max(1, Math.round(quantized));
  // Whole-cycle quantization bounds the effective speed at ½×nominal
  // everywhere EXCEPT the min-1-cycle clamp, where a shrinking distance made
  // slow-motion unbounded: a 0.1 m walk over a full 1 s cycle skated at
  // 0.1 m/s with full-rate leg swing (#1065). Hold the same ½ floor there by
  // COMPRESSING the single cycle (a quick, short step): the whole cycle
  // still plays, so loop continuity and exact arrival are untouched.
  const base: IAutoMovieMotion =
    quantized < 0.5 ? scaleMotionClipTime(gait, quantized / 0.5) : gait;
  const heading: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    direction,
    1 / directionLength,
  );
  // Whole cycles quantize the clip length; snap the baked velocity so the
  // clip arrives at exactly `distance` (followPathMotion's policy). Baking
  // the requested speed verbatim would travel speed×cycles×duration and miss
  // the destination by up to half a stride.
  const velocity: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    heading,
    distance / (cycles * base.duration),
  );
  const facing: IAutoMovieQuaternion | undefined = faceTravel
    ? AutoMovieEngineQuaternion.prepareAxisAngle(MOTION_ROOT_WORLD_UP)(
        (Math.atan2(heading.x, heading.z) * 180) / Math.PI,
      )
    : undefined;
  return prepareTravelMotion(id, base, cycles, velocity, facing);
}
