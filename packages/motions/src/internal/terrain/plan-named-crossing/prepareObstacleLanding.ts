import {
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBounds,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanFrameTurn } from "../../reference-frames/humanFrameTurn";
import { readHumanFrameProp } from "../../reference-frames/readHumanFrameProp";
import type { IHumanFramePrepared } from "../../stair-contact/IHumanFramePrepared";
import { refusal as crossingSurfaceRefusal } from "../crossing-surface/refusal";
import { BEYOND } from "./BEYOND";
import type { ILanding } from "./ILanding";

/**
 * Land on the floor beyond an obstacle that spans the path ahead.
 */
export function prepareObstacleLanding(
  context: IAutoMovieMotionHumanActionContext,
  frame: IHumanFramePrepared,
): (obstacle: string) => IAutoMovieResult<ILanding, IAutoMovieMotionError, null> {
  const beyond: number = BEYOND * context.body.measure.footLength;
  return (obstacle: string): IAutoMovieResult<ILanding, IAutoMovieMotionError, null> => {
    const reader: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, obstacle);
    const shapes: readonly IAutoMoviePhysicalShape[] | undefined = reader?.prop.shapes;
    if (reader === undefined || !shapes?.length)
      return crossingSurfaceRefusal(
        context,
        "obstacle",
        obstacle,
        "the object has no collision shapes to cross",
      );
    const world: IAutoMovieRigidTransform = reader.frame(context.offset);
    const placed: IAutoMovieRigidTransform = {
      position: frame.local(world.position),
      rotation: AutoMovieEngineQuaternion.multiply(
        humanFrameTurn(-context.entry.posture.yaw),
        world.rotation,
      ),
    };
    const extents: IAutoMoviePhysicalShapeBounds.IResult[] = shapes.map(
      (shape: IAutoMoviePhysicalShape): IAutoMoviePhysicalShapeBounds.IResult =>
        AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(placed),
    );
    const far: number = Math.max(
    ...extents.map(
      (e: IAutoMoviePhysicalShapeBounds.IResult): number => e.max.z,
    ),
  );
    const near: number = Math.min(
    ...extents.map(
      (e: IAutoMoviePhysicalShapeBounds.IResult): number => e.min.z,
    ),
  );
    const left: number = Math.min(
    ...extents.map(
      (e: IAutoMoviePhysicalShapeBounds.IResult): number => e.min.x,
    ),
  );
    const right: number = Math.max(
    ...extents.map(
      (e: IAutoMoviePhysicalShapeBounds.IResult): number => e.max.x,
    ),
  );
    if (near <= 0 || far <= near || left >= 0 || right <= 0)
    return crossingSurfaceRefusal(
      context,
      "obstacle",
      obstacle,
      "the named shape must span the path ahead",
    );
    return { success: true, value: {
      params: {
        to: frame.point({
          x: 0,
          y: 0,
          z: far + beyond,
        }),
      },
      subjects: [obstacle],
    } };
  };
}
