import {
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanColliders,
  IAutoMoviePhysicalHullFaces,
  IAutoMoviePhysicalShape,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { HumanColliderBound } from "../collider-placement/bounds/HumanColliderBound";
import type { IHumanAuditPreparedShapes } from "./IHumanAuditPreparedShapes";
import type { IHumanAuditProbeBall } from "./IHumanAuditProbeBall";
import { prepareHumanAuditShapeDistance } from "./prepareHumanAuditShapeDistance";

const PREPARED_SHAPES: WeakMap<
  readonly IAutoMoviePhysicalShape[],
  IHumanAuditPreparedShapes
> = new WeakMap();

/**
 * Prepare and cache bounding spheres, hull face planes, and non-hull distance
 * readers for a collider segment's shape array.
 */
export function prepareMotionHumanAuditShapes(
  shapes: readonly IAutoMoviePhysicalShape[],
): IHumanAuditPreparedShapes {
  const cached: IHumanAuditPreparedShapes | undefined =
    PREPARED_SHAPES.get(shapes);
  if (cached !== undefined) return cached;
  const count: number = shapes.length;
  const balls: IHumanAuditProbeBall[] = new Array<IHumanAuditProbeBall>(count);
  const inverses: (IAutoMovieQuaternion | undefined)[] = new Array<
    IAutoMovieQuaternion | undefined
  >(count);
  const hulls: (readonly IAutoMoviePhysicalHullFaces.IFace[] | undefined)[] =
    new Array<readonly IAutoMoviePhysicalHullFaces.IFace[] | undefined>(count);
  const distances: (AutoMovieEnginePhysics.SegmentDistance | undefined)[] =
    new Array<AutoMovieEnginePhysics.SegmentDistance | undefined>(count);
  let allHulls: boolean = true;
  for (let s: number = 0; s < count; ++s) {
    const shape: IAutoMoviePhysicalShape = shapes[s]!;
    const ball: IAutoMovieMotionHumanColliders.IBall =
      HumanColliderBound(shape);
    const squared: number = ball.radius * ball.radius;
    balls[s] = {
      centre: AutoMovieEngineVector3.add(
        shape.transform.position,
        AutoMovieEngineQuaternion.rotateVector(
          shape.transform.rotation,
          ball.centre,
        ),
      ),
      radius: ball.radius,
      outsideSquared:
        squared >= 2 ** -1000 &&
        squared <= 2 ** 1000 &&
        Math.sqrt(squared) >= ball.radius
          ? squared
          : Infinity,
    };
    if (shape.kind === "hull") {
      inverses[s] = AutoMovieEngineQuaternion.inverse(shape.transform.rotation);
      hulls[s] = AutoMovieEnginePhysics.physicalShapeHull(shape).faces;
      distances[s] = undefined;
    } else {
      allHulls = false;
      inverses[s] = undefined;
      hulls[s] = undefined;
      distances[s] = prepareHumanAuditShapeDistance(shape);
    }
  }
  const prepared: IHumanAuditPreparedShapes = {
    shapes,
    balls,
    inverses,
    hulls,
    distances,
    allHulls,
  };
  PREPARED_SHAPES.set(shapes, prepared);
  return prepared;
}
