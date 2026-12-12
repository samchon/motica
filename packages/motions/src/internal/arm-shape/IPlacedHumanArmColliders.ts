import {
  AutoMovieEnginePhysics,
  type AutoMovieEnginePhysicsGjkTypes,
} from "@automovie/engine";
import type { IAutoMovieMotionHumanArmGeometry } from "@automovie/interface";

/**
 * An arm's collider shapes at one placement and the readers of their
 * convex solids. Each reader binds the shape's fixed local geometry before
 * the arm is placed.
 */
export interface IPlacedHumanArmColliders {
  /**
   * The shapes, in the frame's collider order.
   */
  shapes: readonly IAutoMovieMotionHumanArmGeometry.IShape[];
  /**
   * The reader of a shape's convex solid at this placement.
   */
  solid: (index: number) => AutoMovieEnginePhysicsGjkTypes.ISolid;
  distance: (index: number) => AutoMovieEnginePhysics.SegmentDistance;
}
