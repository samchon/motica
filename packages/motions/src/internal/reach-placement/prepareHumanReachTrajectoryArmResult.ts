import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanHandAlignment } from "../hand-kinematics/prepareHumanHandAlignment";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { FORWARD } from "../reference-frames/FORWARD";
import { UP } from "../reference-frames/UP";
import type { HumanReachTrajectoryRead } from "./HumanReachTrajectoryRead";
import type { IHumanReachTrajectoryGoal } from "./IHumanReachTrajectoryGoal";
import { held } from "./prepare-human-reach-trajectory-arm/held";
import { heldLine } from "./prepare-human-reach-trajectory-arm/heldLine";
import { onto } from "./prepare-human-reach-trajectory-arm/onto";
import { prepareArmGoal } from "./prepare-human-reach-trajectory-arm/prepareArmGoal";
import { prepareHint } from "./prepare-human-reach-trajectory-arm/prepareHint";
import { prepareFoldHumanReach } from "./prepareFoldHumanReach";
import { prepareHumanReachGoalSample } from "./prepareHumanReachGoalSample";
import { prepareHumanReachEffectorFrame } from "./prepareHumanReachEffectorFrame";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/*
 * The trajectory of a limb's goal stages, the solver behind
 * `AutoMovieMotionHumanReach`: each effector goal read as the end joint's limb
 * goal at a second, and the stages joined into one goal over the action.
 *
 * A goal's effector frame is the target frame, composed with the goal's
 * offset, turned half a turn about its +Z for a `contact` alignment so the
 * effector's outward +Y faces into the target's +Y and its forward +Z stays the
 * target's. A hand surface's rest normal and forward are turned onto that
 * frame's +Y and +Z (`HumanHand.align`), and the wrist placed so the surface
 * lies on the frame's origin; a held prop's point puts the holding hand where
 * its custody offset at the entry carries the point onto the frame; a foot
 * point does the same with its sole socket for the ankle. Each stage is held
 * from its arrival to its leave, and consecutive stages are joined by the
 * minimum-jerk blend of their limb goals (Flash and Hogan 1985), so the end
 * joint arrives and leaves every held goal at rest and the rate matches at
 * each join.
 */

/**
 * An arm goal's read: the wrist goal that puts the hand surface or the held
 * prop's point on the effector frame. With no elbow named, the elbow takes
 * the place of least strain (`IAutoMovieHumanLimbGoal.elbow`), the hanging
 * arm's hint standing in where none is legal.
 * Parameter context: The occurrence's context.
 * Parameter props: The goal and its reading.
 * Returns: The read.
 * Refuses with `parameter` (axis `goal.effector`) for an effector an arm
 * does not carry, and with `affordance` (axis `goal.effector.prop`) for a
 * held prop the arm's hand does not hold at the entry.
 */
export function prepareHumanReachTrajectoryArmResult(
  context: IAutoMovieMotionHumanActionContext,
  props: IHumanReachTrajectoryGoal,
  carried?: IAutoMovieRigidTransform,
): IAutoMovieResult<HumanReachTrajectoryRead, IAutoMovieMotionError, null> {
  const effector: IAutoMovieMotionHumanEffector = props.goal.effector;
  const frame: ReturnType<typeof prepareHumanReachEffectorFrame> =
    prepareHumanReachEffectorFrame(context, props);
  const hint: ReturnType<typeof prepareHint> = prepareHint(context, props);
  if (effector.type === "hand") {
    const armGoal: ReturnType<typeof prepareArmGoal> = prepareArmGoal(
      context,
      props,
    );
    const surface: IAutoMovieMotionHumanHand.Surface =
      effector.surface ?? "palm";
    const rest: IAutoMovieMotionHumanHand.IFrame = humanHandPrepareOffset(
      context.body,
      props.side,
      surface,
      props.shape,
    )();
    // Like Godot's TwoBoneIK3D::_init_joints, bind the fixed rig geometry
    // separately from the current target frame.
    const align: (
      world: Pick<IAutoMovieMotionHumanHand.IFrame, "normal" | "forward">,
    ) => IAutoMovieQuaternion = prepareHumanHandAlignment(rest);
    const offset: Readonly<IAutoMovieVector3> = Object.freeze({
      ...rest.point,
    });
    const read: HumanReachTrajectoryRead = prepareHumanReachGoalSample(frame, hint, props.trace, (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
      at: IAutoMovieRigidTransform,
      bend: IAutoMovieVector3,
    ): ReturnType<typeof armGoal> => {
      const rotation: IAutoMovieQuaternion = align({
        normal: AutoMovieEngineQuaternion.rotateVector(at.rotation, UP),
        forward: AutoMovieEngineQuaternion.rotateVector(at.rotation, FORWARD),
      });
      return armGoal(posture, t, {
        surface,
        shape: props.shape,
        point: at.position,
        rotation,
        bend,
        offset,
      });
    });
    return { success: true, value: read };
  }
  if (effector.type === "held" || effector.type === "worn") {
    const carrying: ReturnType<typeof held> = held(
      context,
      props.side,
      effector,
      carried,
    );
    if (!carrying.success) return carrying;
    const offset: IAutoMovieRigidTransform = carrying.value;
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      offset.rotation,
    );
    const lined: ReturnType<typeof heldLine> | undefined =
      effector.type === "held" && effector.axis !== undefined
        ? heldLine(context, props.side, effector.prop, effector.axis)
        : undefined;
    const warnings: readonly IAutoMovieMotionError[] = [
      ...(carrying.warnings ?? []),
      ...(lined?.warnings ?? []),
    ];
    if (lined !== undefined && !lined.success)
      return { ...lined, ...(warnings.length === 0 ? {} : { warnings }) };
    const line: IAutoMovieVector3 | undefined = lined?.value;
    const armGoal: ReturnType<typeof prepareArmGoal> = prepareArmGoal(
      context,
      props,
    );
    const read: HumanReachTrajectoryRead = prepareHumanReachGoalSample(frame, hint, props.trace, (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
      at: IAutoMovieRigidTransform,
      bend: IAutoMovieVector3,
    ): ReturnType<typeof armGoal> => {
      // The hand's world turn that lays the held point's frame on the
      // effector frame: the frame less the point's turn in the hand.
      const whole: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(at.rotation, inverse),
      );
      // With a held line, only the line is laid on the frame's +Z: the
      // whole frame's turn, corrected by the least turn that brings the
      // line onto +Z, the turn about the line left to the goal's freedom.
      const rotation: IAutoMovieQuaternion =
        line === undefined
          ? whole
          : AutoMovieEngineQuaternion.normalize(
              AutoMovieEngineQuaternion.multiply(
                onto(
                  AutoMovieEngineQuaternion.rotateVector(whole, line),
                  AutoMovieEngineQuaternion.rotateVector(at.rotation, FORWARD),
                  AutoMovieEngineQuaternion.rotateVector(at.rotation, UP),
                ),
                whole,
              ),
            );
      return armGoal(posture, t, {
        surface: "wrist",
        shape: props.shape,
        point: at.position,
        rotation,
        bend,
        offset: offset.position,
      });
    });
    return { success: true, value: read, ...(warnings.length === 0 ? {} : { warnings }) };
  }
  if (effector.type === "elbow" || effector.type === "forearm") {
    const folded: ReturnType<typeof prepareFoldHumanReach> = prepareFoldHumanReach(
      context,
      props,
      "arm",
      effector.type === "forearm" ? (effector.at ?? 0.5) : 0,
      frame,
      hint,
    );
    props.uses.push(...folded.uses);
    return { success: true, value: folded.read };
  }
  return refuseHumanMotion({
    performer: context.subject,
    kind: "parameter",
    axis: "goal.effector",
    value: effector.type,
    feasible: {
      kind: "alternatives",
      values: ["hand", "held", "worn", "elbow", "forearm"],
    },
    reason: `an arm's reach puts a hand surface, a held or worn prop's point, the elbow or the forearm on its goal, not the ${effector.type}`,
    fix: "name a hand surface, a held prop's point, the elbow or the forearm as the effector",
  }, context.offset + props.opening);
}
