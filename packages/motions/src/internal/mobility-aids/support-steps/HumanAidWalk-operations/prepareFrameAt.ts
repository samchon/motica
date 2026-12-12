import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IAdvance } from "./IAdvance";
import { LIFT } from "./LIFT";

/**
 * Read the supported prop pose or its single minimum-jerk swing between
 * placements.
 */
export function prepareFrameAt(
  moves: readonly IAdvance[],
  start: IAutoMovieRigidTransform,
): (t: number) => IAutoMovieRigidTransform {
  const { share } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const first: IAutoMovieRigidTransform = structuredClone(start);
  const swings: readonly {
    move: IAdvance;
    duration: number;
    position: (ratio: number) => IAutoMovieVector3;
    rotation: (ratio: number) => IAutoMovieQuaternion;
  }[] = moves.map((move: IAdvance) => ({
    move,
    duration: move.end - move.start,
    position: AutoMovieEngineVector3.prepareLerp(
      move.from.position,
      move.to.position,
    ),
    rotation: AutoMovieEngineQuaternion.prepareSlerp(
      move.from.rotation,
      move.to.rotation,
    ),
  }));
  return (t: number): IAutoMovieRigidTransform => {
    let stable: IAutoMovieRigidTransform = first;
    for (const { move, duration, position, rotation } of swings) {
      if (t < move.start) return structuredClone(stable);
      if (t < move.end) {
        const u: number = (t - move.start) / duration;
        const blend: number = share(u);
        const swung: IAutoMovieVector3 = position(blend);
        const height: number = share(2 * Math.min(u, 1 - u));
        return {
          position: { ...swung, y: swung.y + LIFT * height },
          rotation: rotation(blend),
        };
      }
      stable = move.to;
    }
    return structuredClone(stable);
  };
}
