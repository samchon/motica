import { AutoMovieEnginePhysicalProjectile } from "@automovie/engine";
import type { IAutoMovieMotionProp, IAutoMovieResult } from "@automovie/interface";

import type { IFractureSupport } from "./IFractureSupport";
import { refusePropMotion } from "./refusePropMotion";

/** Lift the level plane to the height at which the reference point stops. */
export function prepareFractureFloor(
  support: number,
  floor: number,
):
  | IAutoMovieResult.ISuccess<IFractureSupport["floor"], IAutoMovieMotionProp.IError<"floor">>
  | IAutoMovieResult.IFailure<null, IAutoMovieMotionProp.IError<"floor">> {
  if (!(Math.abs(support) < Infinity))
    return refusePropMotion("", "fractureFloor", null, "floor", {
      axis: "floor",
      value: floor,
      feasible: null,
      fix: "Use a representable floor height relative to the placed pieces.",
    });
  return {
    success: true,
    value: AutoMovieEnginePhysicalProjectile.planeCollider(
      "floor",
      { x: 0, y: support, z: 0 },
      { x: 0, y: 1, z: 0 },
    ),
  };
}
