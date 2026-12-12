import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ILine } from "./ILine";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import type { IRead } from "./IRead";
import { refusal } from "./refusal";

/**
 * Read a rope line.
 * Parameter context: The action's context.
 * Parameter subject: The rope prop.
 * Parameter id: Its bar affordance.
 * Returns: The line.
 * If the prop moves or has no bar of that id with a
 * length.
 */
export function read(
  context: IRead,
  subject: string,
  id: string,
  mode?: "fixedRigid",
): IAutoMovieResult<ILine, IAutoMovieMotionError, null> {
  const staged: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
  if (!staged.success) return staged;
  const reader: IAutoMovieMotionHumanPropReader = staged.value;
  const bar: IAutoMovieAffordance | undefined = reader.prop.affordances?.find(
    (item: IAutoMovieAffordance): boolean =>
      item.id === id && item.kind === "bar",
  );
  if (
    reader.prop.motion !== undefined ||
    bar?.length === undefined ||
    bar.length <= 0
  )
    return refusal("line", id, `${subject} has no fixed rope line ${id}`, context.offset);
  if (
    mode === "fixedRigid" &&
    (reader.prop.fixed !== true ||
      reader.prop.soft !== undefined ||
      (reader.prop.tethers?.length ?? 0) !== 0 ||
      bar.frame.scale.x !== 1)
  )
    return refusal("line", id, "the crawl needs a fixed rigid rope of unit length scale", context.offset);
  const placed: ReturnType<typeof readHumanValidation<IAutoMovieRigidTransform>> =
    readHumanValidation(context, () => reader.frame(context.offset));
  if (!placed.success) return placed;
  const world: IAutoMovieRigidTransform = placed.value;
  const center: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    world.position,
    AutoMovieEngineQuaternion.rotateVector(
      world.rotation,
      bar.frame.translation,
    ),
  );
  let axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.multiply(world.rotation, bar.frame.rotation),
    { x: 1, y: 0, z: 0 },
  );
  if (axis.y < -1e-6) axis = AutoMovieEngineVector3.scale(axis, -1);
  const value: ILine = {
    low: AutoMovieEngineVector3.add(
      center,
      AutoMovieEngineVector3.scale(axis, -bar.length / 2),
    ),
    high: AutoMovieEngineVector3.add(
      center,
      AutoMovieEngineVector3.scale(axis, bar.length / 2),
    ),
    axis,
    length: bar.length,
    floor: world.position.y,
  };
  return { ...placed, value };
}
