import {
  AutoMovieEnginePhysics,
  type AutoMovieEnginePhysicsGjkTypes,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieMotionHumanColliders,
} from "@automovie/interface";

import type { IPlacedHumanArmColliders } from "./IPlacedHumanArmColliders";
import { prepareBoundedHumanArmShape } from "./prepareBoundedHumanArmShape";
import { prepareHumanArmColliderReaders } from "./prepareHumanArmColliderReaders";
import { prepareHumanArmShapeBox } from "./prepareHumanArmShapeBox";

/**
 * The arm's collider shapes and solids at a placement (`IPlacedColliders`).
 * Parameter frame: The frame.
 * Returns: The reader of the shapes and their solids at the arm placed in it.
 */
export function preparePlacedHumanArmColliders(
  frame: IAutoMovieMotionHumanArmGeometry.IFrame,
): (
  placed: IAutoMovieMotionHumanArmGeometry.IPlaced,
) => IPlacedHumanArmColliders {
  const colliders = prepareHumanArmColliderReaders(frame, (collider, shape) => {
    const bounded = prepareBoundedHumanArmShape(
      collider.bone,
      collider.part,
      shape,
      prepareHumanArmShapeBox(shape),
    );
    const solid = prepareSolid(shape);
    const distance = prepareDistance(shape);
    return (pose) => ({ shape: bounded(pose), solid, distance });
  });
  return (
    placed: IAutoMovieMotionHumanArmGeometry.IPlaced,
  ): IPlacedHumanArmColliders => {
    const shapes: ReturnType<typeof colliders> = colliders(placed);
    const solids: (AutoMovieEnginePhysicsGjkTypes.ISolid | undefined)[] = [];
    const distances: (AutoMovieEnginePhysics.SegmentDistance | undefined)[] = [];
    return {
      shapes: shapes.map((entry) => entry.shape),
      solid: (index: number): AutoMovieEnginePhysicsGjkTypes.ISolid => {
        const placed = shapes[index]!;
        return (solids[index] ??= placed.solid(placed.shape.pose));
      },
      distance: (index: number): AutoMovieEnginePhysics.SegmentDistance => {
        const placed = shapes[index]!;
        return (distances[index] ??= placed.distance(placed.shape.pose));
      },
    };
  };
}

function prepareDistance(
  shape: IAutoMovieMotionHumanColliders.IPlaced["shapes"][number],
): ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance> {
  try {
    return AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape);
  } catch (error) {
    return () => (): never => {
      throw error; };
  }
}

function prepareSolid(
  shape: IAutoMovieMotionHumanColliders.IPlaced["shapes"][number],
): ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid> {
  try {
    return AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid(shape);
  } catch (error) {
    return (): never => {
      throw error;
    };
  }
}
