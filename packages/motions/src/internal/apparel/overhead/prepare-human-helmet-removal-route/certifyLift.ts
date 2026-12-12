import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  type AutoMovieEnginePhysicsGjkTypes,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanColliders,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { raisedWitness } from "./raisedWitness";
import { refuse } from "./refuse";

/** The fixed-attitude linear lift sweeps each convex part along one chord. */
export function certifyLift(
  prop: string,
  shapes: readonly IAutoMoviePhysicalShape[],
  colliders: readonly IAutoMovieMotionHumanColliders.IPlaced[],
  seated: IAutoMovieRigidTransform,
  raised: IAutoMovieRigidTransform,
  upward: IAutoMovieVector3,
): ReturnType<typeof refuse> | undefined {
  // The engine's convex cast uses both endpoints of the solid's support hull.
  // Minimum-jerk timing only changes how fast the shell follows that chord.
  const floor: number = -AutoMovieEngineFilmTolerance.RIGID;
  const distance: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeGjk> =
    AutoMovieEnginePhysics.preparePhysicalShapeGjk(floor);
  const separates: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeGjk> =
    AutoMovieEnginePhysics.preparePhysicalShapeGjk(0);
  const body: readonly AutoMovieEnginePhysicsGjkTypes.ISolid[] =
    colliders.flatMap(({ pose, shapes }) =>
      shapes.map((shape): AutoMovieEnginePhysicsGjkTypes.ISolid =>
        AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid(shape)(pose),
      ),
    );
  for (const shape of shapes) {
    const place: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid> =
      AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid(shape);
    const swept: AutoMovieEnginePhysicsGjkTypes.ISolid =
      AutoMovieEnginePhysics.physicalShapeGjkCast(
        place(seated),
        place(raised),
        0,
      );
    let witness: AutoMovieEnginePhysicsGjkTypes.ISolid | null | undefined;
    for (const obstacle of body) {
      const bound: AutoMovieEnginePhysicsGjkTypes.IBound = distance(
        swept,
        obstacle,
      );
      if (bound.lower >= floor) continue;
      if (bound.upper >= floor) {
        if (witness === undefined) witness = raisedWitness(swept, upward);
        if (witness !== null && separates(witness, obstacle, upward).lower > 0)
          continue;
      }
      return refuse(
        "reach",
        "prop",
        prop,
        "the shell intersects the displayed head or upper body during the lift",
      );
    }
  }
  return undefined;
}
