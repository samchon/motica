import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ICoverFace } from "./ICoverFace";
import type { ICoverWallContext } from "./ICoverWallContext";
import { refuseCoverWall } from "./refuseCoverWall";

/**
 * Read the face of the fixed prop `subject` at the action's clock offset.
 *
 * The face passes through the prop's origin with its outward normal along the
 * prop's `+Z`. Its length, the width of affordance `face`, runs along `+X`. A
 * wall archetype stands in its `XY` plane and names its front face `face`.
 * Refuses a moving prop and an affordance without a positive width.
 */
export function readCoverWall(
  context: ICoverWallContext,
  subject: string,
  face: string,
): IAutoMovieResult<ICoverFace, IAutoMovieMotionError, null> {
  const reader: IAutoMovieMotionHumanPropReader = context.prop(subject);
  const affordance: IAutoMovieAffordance | undefined =
    reader.prop.affordances?.find(
      (item: IAutoMovieAffordance): boolean => item.id === face,
    );
  if (
    reader.prop.motion !== undefined ||
    affordance?.width === undefined ||
    affordance.width <= 0
  )
    return refuseCoverWall(
      "face",
      face,
      `${subject} has no fixed face ${face} with a width`,
      context.offset,
    );
  const world: IAutoMovieRigidTransform = reader.frame(context.offset);
  function flat(v: IAutoMovieVector3): IAutoMovieVector3 {
    return AutoMovieEngineVector3.normalize({ x: v.x, y: 0, z: v.z });
  }
  const value: ICoverFace = {
    center: { ...world.position, y: 0 },
    normal: flat(
      AutoMovieEngineQuaternion.rotateVector(world.rotation, {
        x: 0,
        y: 0,
        z: 1,
      }),
    ),
    axis: flat(
      AutoMovieEngineQuaternion.rotateVector(world.rotation, {
        x: 1,
        y: 0,
        z: 0,
      }),
    ),
    half: affordance.width / 2,
  };
  return { success: true, value };
}
