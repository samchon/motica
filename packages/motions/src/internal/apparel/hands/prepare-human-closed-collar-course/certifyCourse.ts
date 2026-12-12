import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  type AutoMovieEnginePhysicsGjkTypes,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanColliders,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";
import { wardrobeFinding } from "../wardrobeFinding";

/** The engine's convex cast is exact over a straight span with fixed rotation. */
export function certifyCourse(
  shapes: readonly IAutoMoviePhysicalShape[],
  colliders: readonly IAutoMovieMotionHumanColliders.IPlaced[],
  route: readonly [IAutoMovieRigidTransform, IAutoMovieRigidTransform, IAutoMovieRigidTransform],
  garment: string,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined {
  const floor: number = -AutoMovieEngineFilmTolerance.RIGID;
  const gap: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeGjk> =
    AutoMovieEnginePhysics.preparePhysicalShapeGjk(floor);
  const obstacles: readonly AutoMovieEnginePhysicsGjkTypes.ISolid[] =
    colliders.flatMap(({ pose, shapes }) =>
      shapes.map((shape) =>
        AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid(shape)(pose),
      ),
    );
  for (const shape of shapes) {
    const read: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid> =
      AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid(shape);
    const [a, b, c]: AutoMovieEnginePhysicsGjkTypes.ISolid[] = route.map(read);
    for (const sweep of [
      AutoMovieEnginePhysics.physicalShapeGjkCast(a!, b!, 0),
      AutoMovieEnginePhysics.physicalShapeGjkCast(b!, c!, 0),
    ])
      if (obstacles.some((other) => gap(sweep, other).lower < floor))
        return refuseHumanMotion(wardrobeFinding("reach", garment, "the collar rim cannot clear the displayed head or upper torso along the straight route"));
  }
  return undefined;
}
