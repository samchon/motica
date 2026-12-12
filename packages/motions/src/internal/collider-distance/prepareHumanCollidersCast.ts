import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanCollidersReading } from "./prepareHumanCollidersReading";

/**
 * The first point of a posed body's colliders along a ray, by sphere tracing:
 * the signed distance at a point is how far the ray may advance without
 * passing a surface. The engine's shared ray traces those steps and reads the
 * distance gradient at a hit. A ray that starts inside the body hits at its
 * start. A hand surface laid on the trunk takes its place and facing from
 * this, on the colliders themselves.
 * Parameter body: The body.
 * Returns: The stage of the posed bones to test, world frame, a segment whose bone
 * is absent not tested, giving the reader of the hit, or `undefined` when the ray
 * misses within its reach or exhausts the trace step budget, from the ray's
 * start, world metres, where it runs, any non-zero vector, and how far, metres.
 * A ray also misses when no tested segment has a shape.
 */
export function prepareHumanCollidersCast(
  body: IAutoMovieMotionHumanBody,
): (
  bones: IAutoMovieResolvedBones,
) => (
  from: IAutoMovieVector3,
  direction: IAutoMovieVector3,
  reach: number,
) => IAutoMovieMotionHumanColliders.IHit | undefined {
  const reading: ReturnType<typeof prepareHumanCollidersReading> =
    prepareHumanCollidersReading(body);
  return (bones: IAutoMovieResolvedBones) => reading(bones).cast;
}
