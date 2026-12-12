import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  type AutoMovieEnginePhysicsGjkTypes,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBounds,
  IAutoMovieResult,
} from "@automovie/interface";

import { wardrobeFinding } from "../../apparel/hands/wardrobeFinding";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import type {
  IHumanClosedCollarRemovalCourse as IRemovalCourse,
} from "../../apparel/overhead/IHumanClosedCollarRemovalCourse";
import { ORIGIN } from "../../reference-frames/ORIGIN";

/** Bound the rigid sweep and its wrist fit's allowed positional drift. */
export function certifyLift(garment: string, { shapes, colliders, seated, raised }: IRemovalCourse): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const floor: number = -AutoMovieEngineFilmTolerance.RIGID;
  const gap: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeGjk> =
    AutoMovieEnginePhysics.preparePhysicalShapeGjk(floor);
  const obstacles: readonly AutoMovieEnginePhysicsGjkTypes.ISolid[] = colliders.flatMap(
    ({ pose, shapes }) =>
      shapes.map(
        (shape: IAutoMoviePhysicalShape): AutoMovieEnginePhysicsGjkTypes.ISolid =>
          AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid(shape)(pose),
      ),
  );
  let radius: number = 0;
  for (const shape of shapes) {
    const read: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid> =
      AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid(shape);
    const swept: AutoMovieEnginePhysicsGjkTypes.ISolid = AutoMovieEnginePhysics.physicalShapeGjkCast(
      read(seated),
      read(raised),
      AutoMovieEngineFilmTolerance.REFINEMENT,
    );
    if (obstacles.some((other: AutoMovieEnginePhysicsGjkTypes.ISolid): boolean => gap(swept, other).lower < floor))
      return refuseHumanMotion(wardrobeFinding("reach", garment, "the collar rim cannot clear the displayed head or upper body during removal"));
    const { min, max }: IAutoMoviePhysicalShapeBounds.IResult =
      AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(ORIGIN);
    radius = Math.max(radius, Math.hypot(
      Math.max(-min.x, max.x), Math.max(-min.y, max.y), Math.max(-min.z, max.z),
    ));
  }
  return { success: true, value: radius };
}
