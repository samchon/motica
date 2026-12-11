import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import { FORWARD } from "../reference-frames/FORWARD";
import { LEFT } from "../reference-frames/LEFT";
import type { IWallRunHumanWallRunWall as IWall } from "./IWallRunHumanWallRunWall";
import { wallRunHumanWallRunFlat as flat } from "./wallRunHumanWallRunFlat";
import { wallRunHumanWallRunUpTo as upTo } from "./wallRunHumanWallRunUpTo";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A wall's named face, read from its frame at the act's start.
 */
export function wallRunHumanWallRunFace(
  context: IAutoMovieMotionHumanActionContext,
  subject: string,
  id: string,
): IAutoMovieResult<IWall, IAutoMovieMotionError, null> {
  const reader: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, subject);
  const affordance: IAutoMovieAffordance | undefined =
    reader?.prop.affordances?.find(
      (item: IAutoMovieAffordance): boolean => item.id === id,
    );
  if (
    reader?.prop.motion !== undefined ||
    affordance?.width === undefined ||
    affordance.width <= 0
  )
    return refuseHumanMotion({
      performer: context.subject,
      kind: "affordance",
      axis: "face",
      value: id,
      reason: `${subject} has no fixed face ${id} with a width`,
      fix: "stage the performer against a fixed wall within reach",
    }, context.offset);
  const world: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAtResult>> = AutoMovieMotionHumanFrame.prepareAtResult(
    context,
    { target: { type: "root", entity: subject } },
  )(0);
  if (!world.success) return world;
  const site: IAutoMovieMotionFrameTargetSite = {
    type: "site",
    entity: subject,
    site: id,
  };
  const placed: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAtResult>> = AutoMovieMotionHumanFrame.prepareAtResult(
    context,
    { target: site },
  )(0);
  if (!placed.success) return world.warnings === undefined ? placed : {
    ...placed,
    warnings: [...world.warnings, ...(placed.warnings ?? [])],
  };
  const frame: IAutoMovieRigidTransform = placed.value;
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    frame.rotation,
  );
  const value: IWall = {
    center: { ...world.value.position, y: 0 },
    floor: context.entry.posture.root.y,
    // A wall's outward normal is its own FORWARD and its run its own LEFT.
    normal: flat(AutoMovieEngineQuaternion.rotateVector(world.value.rotation, FORWARD)),
    axis: flat(AutoMovieEngineQuaternion.rotateVector(world.value.rotation, LEFT)),
    at: (
      point: IAutoMovieVector3,
      normal: IAutoMovieVector3,
    ): IAutoMovieMotionHumanBase.IHoldTarget => ({
      type: "offset",
      of: site,
      transform: {
        position: AutoMovieEngineQuaternion.rotateVector(
          inverse,
          AutoMovieEngineVector3.subtract(point, frame.position),
        ),
        rotation: AutoMovieEngineQuaternion.multiply(inverse, upTo(normal)),
      },
    }),
  };
  return { success: true, value, warnings: [...(world.warnings ?? []), ...(placed.warnings ?? [])] };
}
