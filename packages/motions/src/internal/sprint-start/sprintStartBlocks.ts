import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";

import { humanFrameForward } from "../floor-support/crawl/humanFrameForward";
import { prepareHumanFootPivotPlacement } from "../foot-support/prepareHumanFootPivotPlacement";
import type { IPlacedSprintStartBlocks } from "./IPlacedSprintStartBlocks";
import type { ISprintBlockPlate } from "./ISprintBlockPlate";
import { SPRINT_BLOCK_LATERAL_FRACTION } from "./SPRINT_BLOCK_LATERAL_FRACTION";
import type { SprintBlockPlateId } from "./SprintBlockPlateId";
import type { SprintBlockPlatesEntry } from "./SprintBlockPlatesEntry";
import type { SprintBlocksContext } from "./SprintBlocksContext";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read and admit the two placed block faces and the chosen lead foot. */
export function sprintStartBlocks(
  context: Pick<IAutoMovieMotionHumanActionContext, SprintBlocksContext>,
  subject: string,
  preferred: AutoMovieHumanSide | undefined,
): IAutoMovieResult<IPlacedSprintStartBlocks, IAutoMovieMotionError, null> {
  const block: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
  if (!block.success) return block;
  const read: IAutoMovieMotionHumanPropReader = block.value;
  const frame: ReturnType<typeof readHumanValidation<IAutoMovieRigidTransform>> = readHumanValidation(
    context, (): IAutoMovieRigidTransform => read.frame(context.offset),
  );
  if (!frame.success) return frame;
  const placed: IAutoMovieRigidTransform = frame.value;
  function refuse(reason: string): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return refuseHumanMotion({
      kind: "affordance",
      axis: "on",
      value: subject,
      reason,
      fix: "place a starting block with its front and rear pedals facing up the runner's lane",
    }, context.offset);
  }
  const ahead: IAutoMovieVector3 = humanFrameForward(context.entry.posture.yaw);
  const across: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
    { x: 0, y: 1, z: 0 },
    ahead,
  );
  function plate(id: SprintBlockPlateId): IAutoMovieResult<ISprintBlockPlate, IAutoMovieMotionError, null> {
    const affordance: IAutoMovieAffordance | undefined =
      read.prop.affordances?.find(
        (item: IAutoMovieAffordance): boolean => item.id === id,
      );
    if (affordance?.kind !== "pedal")
      return refuse(`the block needs a pedal affordance named ${id}`);
    const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      placed.rotation,
      affordance.frame.rotation,
    );
    const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      {
        x: 0,
        y: 1,
        z: 0,
      },
    );

    // The sole presses a face that leans back toward the runner: its
    // normal points up and forward, with little component across.
    const forward: number = AutoMovieEngineVector3.dot(up, ahead);
    if (
      up.y <= 0 ||
      forward <= 0 ||
      Math.abs(AutoMovieEngineVector3.dot(up, across)) >=
        forward * SPRINT_BLOCK_LATERAL_FRACTION
    )
      return refuse(`the ${id} plate must face forward and upward in the lane`);
    // The face's lower edge: half its depth down the face from its
    // centre, along the frame's Z turned to point down the slope.
    const slope: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      {
        x: 0,
        y: 0,
        z: 1,
      },
    );
    const down: IAutoMovieVector3 =
      slope.y < 0 ? slope : AutoMovieEngineVector3.scale(slope, -1);
    return { success: true, value: {
      point: AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.add(
          placed.position,
          AutoMovieEngineQuaternion.rotateVector(
            placed.rotation,
            affordance.frame.translation,
          ),
        ),
        AutoMovieEngineVector3.scale(down, (affordance.depth ?? 0) / 2),
      ),
      yaw: (Math.atan2(up.x, up.z) * 180) / Math.PI,
      pitch: (-Math.atan2(Math.hypot(up.x, up.z), up.y) * 180) / Math.PI,
    } };
  }
  const fore: ReturnType<typeof plate> = plate("front");
  if (!fore.success) return fore;
  const back: ReturnType<typeof plate> = plate("rear");
  if (!back.success) return back;
  const plates: Record<SprintBlockPlatesEntry, ISprintBlockPlate> = {
    front: fore.value,
    rear: back.value,
  };

  // The front plate sits ahead of the rear one and to one side of the
  // rail; that side is the front foot's.
  const between: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    plates.front.point,
    plates.rear.point,
  );
  const lateral: number = AutoMovieEngineVector3.dot(between, across);
  if (
    AutoMovieEngineVector3.dot(between, ahead) <= 0 ||
    Math.abs(lateral) <= 1e-6
  )
    return refuse(
      "the front plate must sit ahead of the rear plate on the other side of the rail",
    );
  const front: AutoMovieHumanSide = lateral > 0 ? "left" : "right";
  if (preferred !== undefined && preferred !== front)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "front",
      value: preferred,
      reason: `the placed front plate is on the runner's ${front}`,
      feasible: { kind: "alternatives", values: [front] },
      fix: `set front to ${front} for this block placement`,
    }, context.offset);
  function foot(
    side: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanFoot.IPlacement {
    const on: ISprintBlockPlate = side === front ? plates.front : plates.rear;
    return prepareHumanFootPivotPlacement(context.body, side, {
      type: "socket",
      socket: "ball",
    })(on.point, on.yaw, on.pitch);
  }
  return { success: true, value: { front, feet: { left: foot("left"), right: foot("right") } } };
}
