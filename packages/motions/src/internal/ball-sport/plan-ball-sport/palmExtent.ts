import {
  AutoMovieEnginePhysics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import {
  prepareHumanTouchEffectorLocal,
} from "../../touch-placement/prepareHumanTouchEffectorLocal";

/**
 * How far a hand's solid reaches past its palm along the palm's normal,
 * metres: the farthest any collider of the hand lies along that normal from
 * the palm's point, read in the hand's rest frame by the collider's support
 * mapping (`AutoMovieEnginePhysics.preparePhysicalShapeSupport`, Gilbert, Johnson
 * and Keerthi 1988). Two palms laid face to face, each this far from the plane
 * between them, meet solid to solid there; laid on one point, the solids of
 * two hands pass into each other by twice it. Zero for a hand without
 * colliders.
 * Parameter body: The body.
 * Parameter side: The hand.
 * Returns: Metres, not negative.
 */
export function palmExtent(
  body: IAutoMovieMotionHumanActionContext["body"],
  side: AutoMovieHumanSide,
): number {
  const palm: IAutoMovieMotionHumanTouchEffector.ILocalResult =
    prepareHumanTouchEffectorLocal(body, side)({
      surface: "palm",
      shape: "flat",
    }).value;
  let extent: number = 0;
  for (const segment of body.colliders.segments) {
    if (segment.bone !== `${side}Hand`) continue;
    const pose: IAutoMovieRigidTransform = {
      position: segment.offset,
      rotation: segment.rotation,
    };
    for (const shape of segment.shapes) {
      const support: ReturnType<
        typeof AutoMovieEnginePhysics.preparePhysicalShapeSupport
      > = AutoMovieEnginePhysics.preparePhysicalShapeSupport(shape);
      extent = Math.max(
        extent,
        AutoMovieEngineVector3.dot(
          AutoMovieEngineVector3.subtract(
            support(pose, palm.normal),
            palm.point,
          ),
          palm.normal,
        ),
      );
    }
  }
  return extent;
}
