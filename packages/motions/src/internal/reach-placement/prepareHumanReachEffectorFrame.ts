import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanVariation,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { IDENTITY } from "../reference-frames/IDENTITY";
import { ZERO } from "../reference-frames/ZERO";
import { prepareLiveHumanFrame } from "../reference-frames/prepareLiveHumanFrame";
import { HUMAN_REACH_OPPOSED } from "./HUMAN_REACH_OPPOSED";
import type { IHumanReachSample } from "./IHumanReachSample";
import type { IHumanReachTrajectoryGoal } from "./IHumanReachTrajectoryGoal";
import { humanReachTrajectoryPartner } from "./humanReachTrajectoryPartner";
import { humanReachTrajectoryTracked } from "./humanReachTrajectoryTracked";

/**
 * The effector frame of a goal at a second on the posture so far there: the
 * target read live at that second or frozen at the hold's opening, a partner
 * read a reaction delay earlier until the contact instant, composed with the
 * goal's offset, turned to oppose a contact, and moved back along the approach
 * by the read's distance.
 */
export function prepareHumanReachEffectorFrame(
  context: IAutoMovieMotionHumanActionContext,
  props: IHumanReachTrajectoryGoal,
): IHumanReachSample<IAutoMovieRigidTransform> {
  const goal: IAutoMovieMotionHumanEffectorGoal = props.goal;
  const live: boolean =
    goal.track === undefined
      ? humanReachTrajectoryTracked(context, goal.target)
      : goal.track === "live";
  const partner: string | undefined = humanReachTrajectoryPartner(
    context,
    goal.target,
  );
  const reaction: IAutoMovieMotionHumanVariation.IReacted | undefined =
    partner === undefined || !live || goal.delay !== undefined
      ? undefined
      : AutoMovieMotionHumanVariation.reaction(context, { stimulus: partner });
  if (reaction !== undefined) props.variations.push(...reaction.uses);
  const delay: number =
    partner === undefined || !live ? 0 : (goal.delay ?? reaction?.delay ?? 0);
  const contact: boolean =
    (goal.align ?? (goal.target.type === "site" ? "contact" : "frame")) ===
    "contact";
  const approach: IAutoMovieVector3 = goal.approach ?? { x: 0, y: -1, z: 0 };
  // The effector's frame in the target's, bound once: the goal's offset, the
  // contact's half turn and the setback along the approach composed in the
  // target's own frame, so a read is one rigid product with the target's
  // frame at its second, as MoveIt binds an attached body's pose in its
  // link's frame and updates only the product (moveit2 5399d2990c18,
  // `moveit_core/robot_state/src/attached_body.cpp`,
  // `AttachedBody::computeTransform`).
  const turn: IAutoMovieQuaternion = goal.offset?.rotation ?? IDENTITY;
  const local: IAutoMovieRigidTransform = {
    position: AutoMovieEngineVector3.subtract(
      goal.offset?.position ?? ZERO,
      AutoMovieEngineVector3.scale(
        AutoMovieEngineQuaternion.rotateVector(turn, approach),
        props.back,
      ),
    ),
    rotation: contact
      ? AutoMovieEngineQuaternion.multiply(turn, HUMAN_REACH_OPPOSED)
      : turn,
  };
  const contactTime: number = context.offset + props.contact;
  const target: ReturnType<typeof prepareLiveHumanFrame> = prepareLiveHumanFrame(
    context,
    goal.target,
    delay > 0
      ? (film: number): number => (film < contactTime ? delay : 0)
      : undefined,
  );
  function locate(frame: IAutoMovieRigidTransform): IAutoMovieRigidTransform {
    return {
      position: AutoMovieEngineVector3.add(
        frame.position,
        AutoMovieEngineQuaternion.rotateVector(frame.rotation, local.position),
      ),
      rotation: AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(frame.rotation, local.rotation),
      ),
    };
  }
  function read(posture: IAutoMovieMotionHumanPosture, t: number): IAutoMovieRigidTransform {
    return locate(target.pose((): IAutoMovieMotionHumanPosture => posture, live ? t : props.opening));
  }
  function observe(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
    axes?: (rotation: IAutoMovieQuaternion) => void,
  ): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    const frame: ReturnType<typeof target.at> = target.at(
      (): IAutoMovieMotionHumanPosture => posture, live ? t : props.opening,
    );
    if (!frame.success) return frame;
    axes?.(frame.value.rotation);
    return { ...frame, value: locate(frame.value) };
  }
  return Object.assign(read, { observe });
}
