import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import {
  AutoMovieEngineFraming,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieComputeModelRestExtent,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypePassage } from "../../core/AutoMovieArchetypePassage";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { admitWindowPassageSearch } from "./admitWindowPassageSearch";

/**
 * A ride's footprint over a window: the floor rectangle holding every posed
 * extent of the ridden model in its root's frame, so swinging limbs, a nodding
 * head and anything the ride carries count.
 */
export function envelopePassageArchetype(
  ride: AutoMovieArchetypeRide.IRide<string, string>,
  from: number,
  to: number,
  step: number,
  carried: (
    seconds: number,
  ) => readonly IAutoMovieVector3[] = (): readonly IAutoMovieVector3[] => [],
): AutoMovieArchetype.IAdmission<AutoMovieArchetypePassage.IFootprint> {
  const window = admitWindowPassageSearch("passage", from, to, step, true);
  if (!window.success) return window;
  const low: IAutoMovieVector3 = { x: Infinity, y: 0, z: Infinity };
  const high: IAutoMovieVector3 = { x: -Infinity, y: 0, z: -Infinity };
  function grow(x: number, z: number): void {
    low.x = Math.min(low.x, x);
    low.z = Math.min(low.z, z);
    high.x = Math.max(high.x, x);
    high.z = Math.max(high.z, z);
  }
  for (let k: number = 0; from + k * step <= to; ++k) {
    const seconds: number = from + k * step;
    const sample: AutoMovieArchetypeRide.ISample<string, string> =
      ride.at(seconds);
    const posed: IAutoMovieComputeModelRestExtent.IResult =
      AutoMovieEngineFraming.computeModelRestExtent(sample.archetype);
    if (posed !== null) {
      grow(posed.min.x, posed.min.z);
      grow(posed.max.x, posed.max.z);
    }

    // A carried body's world points, such as a seated rider's bones, brought into the root's frame.
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      sample.placement.rotation,
    );
    for (const point of carried(seconds)) {
      const local: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        inverse,
        {
          x: point.x - sample.placement.translation.x,
          y: point.y - sample.placement.translation.y,
          z: point.z - sample.placement.translation.z,
        },
      );
      grow(local.x, local.z);
    }
  }
  if (low.x === Infinity)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "passage",
      axis: "ride",
      value: from,
      reason: "no posed model of the ride draws portable geometry",
      fix: "give the passage the body's footprint outline instead",
    });
  return {
    success: true,
    value: {
      outline: [
        { x: low.x, y: 0, z: low.z },
        { x: high.x, y: 0, z: low.z },
        { x: high.x, y: 0, z: high.z },
        { x: low.x, y: 0, z: high.z },
      ],
      radius: 0,
    },
  };
}
