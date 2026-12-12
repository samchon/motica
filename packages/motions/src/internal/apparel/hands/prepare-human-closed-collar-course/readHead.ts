import {
  AutoMovieEnginePhysics,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionError,
  IAutoMoviePhysicalShapeBounds,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";
import { wardrobeFinding } from "../wardrobeFinding";
import type { IHeadFootprint } from "./IHeadFootprint";

/** Read the aperture-plane footprint and the farthest point along its normal. */
export function readHead(
  colliders: readonly IAutoMovieMotionHumanColliders.IPlaced[],
  aperture: IAutoMovieRigidTransform,
  filmTime: number,
): IAutoMovieResult<IHeadFootprint, IAutoMovieMotionError, null> {
  const relative: (world: IAutoMovieRigidTransform) => IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareRelative(aperture);
  const out: IHeadFootprint = { halfWidth: 0, halfHeight: 0, high: -Infinity };
  for (const { bone, shapes, pose } of colliders) {
    if (bone !== "head") continue;
    const at: IAutoMovieRigidTransform = relative(pose);
    for (const shape of shapes) {
      const { min, max }: IAutoMoviePhysicalShapeBounds.IResult =
        AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(at);
      out.halfWidth = Math.max(out.halfWidth, -min.x, max.x);
      out.halfHeight = Math.max(out.halfHeight, -min.y, max.y);
      out.high = Math.max(out.high, max.z);
    }
  }
  if (out.high === -Infinity)
    return refuseHumanMotion(wardrobeFinding("opening", "head", "the body needs displayed head colliders"), filmTime, aperture.position);
  return { success: true, value: out };
}
