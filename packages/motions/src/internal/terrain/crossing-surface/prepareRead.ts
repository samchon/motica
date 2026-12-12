import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCrossing,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanFrameProp } from "../../reference-frames/readHumanFrameProp";
import type { IHumanFramePrepared } from "../../stair-contact/IHumanFramePrepared";
import type { IExtent as ICrossingSurfaceExtent } from "./IExtent";
import { refusal as crossingSurfaceRefusal } from "./refusal";

/*
 * The extent of a crossing's named top surface in the crossing's own frame: `x`
 * across the path, `y` up and `z` along it from the entry, in metres. The
 * surface must belong to a fixed prop and lie level and square to the path, so
 * its four edges are the frame's lines.
 */

/**
 * Read a named surface's extent.
 * Parameter context: The action's context, whose props are read at its start.
 * Parameter frame: The crossing frame.
 * Returns: The reader of a surface's extent.
 * If the prop moves or the surface is missing,
 * undimensioned, sloped or skewed.
 */
export function prepareRead(
  context: IAutoMovieMotionHumanActionContext,
  frame: IHumanFramePrepared,
): (ref: IAutoMovieMotionHumanCrossing.ISurface) => IAutoMovieResult<ICrossingSurfaceExtent, IAutoMovieMotionError, null> {
  return (ref: IAutoMovieMotionHumanCrossing.ISurface): IAutoMovieResult<ICrossingSurfaceExtent, IAutoMovieMotionError, null> => {
    const reader: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, ref.prop);
    if (reader === undefined)
      return crossingSurfaceRefusal(context, "surface.prop", ref.prop, "the crossing surface has no prop in the scene");
    const prop: IAutoMovieMotionHumanProp = reader.prop;
    const surface: IAutoMovieAffordance | undefined = prop.affordances?.find(
    (item: IAutoMovieAffordance): boolean =>
      item.id === ref.point && item.kind === "surface",
  );
    if (
    prop.fixed !== true ||
    prop.motion !== undefined ||
    prop.hasArticulations === true ||
    surface?.width === undefined ||
    surface.depth === undefined
  )
    return crossingSurfaceRefusal(
      context,
      "surface.point",
      ref.point,
      "the crossing needs a fixed level and dimensioned surface",
    );
    const world: IAutoMovieRigidTransform = reader.frame(context.offset);
    const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      world.rotation,
      surface.frame.rotation,
    );
    const at: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      world.position,
      AutoMovieEngineQuaternion.rotateVector(
        world.rotation,
        surface.frame.translation,
      ),
    );
    const center: IAutoMovieVector3 = frame.local(at);
    const across: IAutoMovieVector3 = frame.local(
      AutoMovieEngineVector3.add(
        at,
        AutoMovieEngineQuaternion.rotateVector(rotation, { x: 1, y: 0, z: 0 }),
      ),
    );
    const ahead: IAutoMovieVector3 = frame.local(
      AutoMovieEngineVector3.add(
        at,
        AutoMovieEngineQuaternion.rotateVector(rotation, { x: 0, y: 0, z: 1 }),
      ),
    );
    if (
    AutoMovieEngineQuaternion.rotateVectorY(rotation, { x: 0, y: 1, z: 0 }) < 0.999 ||
    Math.abs(across.z - center.z) > 0.03 ||
    Math.abs(ahead.x - center.x) > 0.03
  )
    return crossingSurfaceRefusal(
      context,
      "surface.point",
      ref.point,
      "the top must be level and square to the crossing path",
    );
    return { success: true, value: {
      left: center.x - surface.width / 2,
      right: center.x + surface.width / 2,
      near: center.z - surface.depth / 2,
      far: center.z + surface.depth / 2,
      height: center.y,
    } };
  };
}
