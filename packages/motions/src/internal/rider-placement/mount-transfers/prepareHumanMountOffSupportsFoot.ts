import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanMountOffFootMotion } from "./IHumanMountOffFootMotion";
import type { IHumanMountOffFootTarget } from "./IHumanMountOffFootTarget";
import type { IHumanMountOffSupportsFrame } from "./IHumanMountOffSupportsFrame";

/**
 * Follow the held ankle's full rotation with its knee and leave the ball
 * socket and the measured swivel branch in their owning ankle coordinates.
 */
export function prepareHumanMountOffSupportsFoot(goal: IHumanMountOffFootTarget, held: IHumanMountOffSupportsFrame): IHumanMountOffFootMotion {
  const bend: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(goal.rotation),
    AutoMovieEngineVector3.subtract(goal.bend, goal.point),
  );
  function place(ankle: IAutoMovieRigidTransform): IHumanMountOffFootTarget {
    return {
      ...goal,
      point: ankle.position,
      rotation: ankle.rotation,
      bend: AutoMovieEngineVector3.add(
        ankle.position,
        AutoMovieEngineQuaternion.rotateVector(ankle.rotation, bend),
      ),
    };
  }
  const end: IHumanMountOffFootTarget = held.end.position === goal.point && held.end.rotation === goal.rotation
    ? goal
    : place(held.end);
  return {
    end,
    velocity: held.velocity,
    spin: held.spin,
    at(t: number): ReturnType<IHumanMountOffFootMotion["at"]> {
      if (t <= 0) return { success: true, value: goal };
      const ankle: ReturnType<typeof held.at> = held.at(t);
      if (!ankle.success)
        return {
          ...ankle,
          value: ankle.value === null ? null : { ...place(ankle.value), planted: false },
        };
      return { ...ankle, value: ankle.value === held.end ? end : place(ankle.value) };
    },
  };
}
