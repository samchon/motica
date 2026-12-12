import {
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanLimits } from "../../authoring/AutoMovieMotionHumanLimits";
import { DOWN } from "../reference-frames/DOWN";
import { FORWARD } from "../reference-frames/FORWARD";
import { ZERO } from "../reference-frames/ZERO";
import { prepareHumanReachGoalSample } from "./prepareHumanReachGoalSample";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import type { IHumanReachTrajectoryGoal } from "./IHumanReachTrajectoryGoal";
import type { IFolded } from "./prepare-fold-human-reach/IFolded";

/**
 * A middle-joint goal's read (an elbow, a forearm's point, a knee or a shin's
 * point laid on the effector frame). A stated fold (`props.fold`, degrees)
 * flexes the middle joint by it, as a check hangs the shank below a raised
 * knee. Otherwise the elbow and the knee fold the limb at the middle joint's
 * flexion range end (`AutoMovieMotionHumanLimits`), as a strike with the elbow
 * or the knee folds the distal segment fully behind the striking joint, and a
 * forearm's or a shin's point lands with the limb near its extension, flexed
 * by the reach margin's least flexion (the defaults' `reach.margin`), as a
 * forearm smash or a round kick's shin lands. The fold lies in the
 * plane through the root joint (the shoulder or the hip), the middle joint
 * and the bend's hint, the distal segment folding away from the hint, the side
 * the joint points to. With no hint (a leg with no pole), the joint points
 * where the least swing that lays the hanging limb (straight down) on the
 * upper segment carries the posture's front, so the shank folds to the
 * thigh's back however high the knee rises: down below a level thigh, under
 * the buttock below a thigh raised past it. A point `share` along the distal
 * segment sets the
 * middle joint back from it by that share of the segment, the fold read once
 * more from there. The end joint's goal is the folded segment's end. An elbow
 * or knee goal places the bend at the contact point and gives it priority
 * over the distal joint's rotation. The root joint and the hint are read on
 * the posture so far at each second.
 */
export function prepareFoldHumanReach(
  context: IAutoMovieMotionHumanActionContext,
  props: IHumanReachTrajectoryGoal,
  limb: "arm" | "leg",
  share: number,
  frame: (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ) => IAutoMovieRigidTransform,
  toward:
    | ((posture: IAutoMovieMotionHumanPosture, t: number) => IAutoMovieVector3)
    | undefined,
): IFolded {
  const placement: Pick<IAutoMovieHumanLimbGoal, "elbow" | "bendPlaced"> =
    props.goal.effector.type === "elbow"
      ? { elbow: "placed" }
      : props.goal.effector.type === "knee"
        ? { bendPlaced: true }
        : {};
  const left: boolean = props.side === "left";
  const lower: number =
    limb === "arm" ? context.body.measure.forearm : context.body.measure.shank;
  const middle: AutoMovieHumanoidBone =
    limb === "arm"
      ? left
        ? "leftLowerArm"
        : "rightLowerArm"
      : left
        ? "leftLowerLeg"
        : "rightLowerLeg";
  const root: AutoMovieHumanoidBone =
    limb === "arm"
      ? left
        ? "leftUpperArm"
        : "rightUpperArm"
      : left
        ? "leftUpperLeg"
        : "rightUpperLeg";
  const least: IAutoMovieMotionHumanDefault.INumbered | undefined =
    share === 0 || props.fold !== undefined
      ? undefined
      : AutoMovieMotionHumanDefaults.number(context, { key: "reach.margin" });
  const flexion: number =
    props.fold ??
    (least === undefined
      ? (AutoMovieMotionHumanLimits.of(context).joints[middle]?.flexion
          ?.maximum ?? 0)
      : least.value);
  const fold: number = (flexion * Math.PI) / 180;
  const axial: number = Math.cos(fold);
  const lateral: number = Math.sin(fold);
  const linked: ReturnType<typeof prepareHumanFrame> = prepareHumanFrame(
    context,
    { type: "link", link: root },
  );
  const swing: (target: IAutoMovieVector3) => IAutoMovieQuaternion =
    AutoMovieEngineMath.prepareRotationBetween(DOWN);
  function place(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
    target: IAutoMovieRigidTransform,
    pole: IAutoMovieVector3 | undefined,
  ): IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> {
    const at: IAutoMovieVector3 = target.position;
    const observed: ReturnType<ReturnType<typeof linked>["at"]> = linked(
      (): IAutoMovieMotionHumanPosture => posture,
    ).at(t);
    if (!observed.success) return observed;
    const shoulder: IAutoMovieVector3 = observed.value.position;
    const front: IAutoMovieVector3 | undefined =
      pole === undefined
        ? prepareHumanFramePoint({ origin: ZERO, yaw: posture.yaw })(FORWARD)
        : undefined;
    // The distal segment's direction with the middle joint at `joint`: the
    // upper segment's line turned by the fold, away from the hint.
    function distal(joint: IAutoMovieVector3): IAutoMovieVector3 {
      const along: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.subtract(joint, shoulder),
      );
      const offset: IAutoMovieVector3 =
        pole === undefined
          ? AutoMovieEngineQuaternion.rotateVector(swing(along), front!)
          : AutoMovieEngineVector3.subtract(pole, joint);
      const square: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        offset,
        AutoMovieEngineVector3.scale(
          along,
          AutoMovieEngineVector3.dot(offset, along),
        ),
      );
      // A hint on the upper segment's line names no side: fold downward.
      const away: IAutoMovieVector3 =
        AutoMovieEngineVector3.length(square) > 1e-9
          ? AutoMovieEngineVector3.normalize(
              AutoMovieEngineVector3.scale(square, -1),
            )
          : AutoMovieEngineVector3.normalize(
              AutoMovieEngineVector3.subtract(
                DOWN,
                AutoMovieEngineVector3.scale(
                  along,
                  AutoMovieEngineVector3.dot(DOWN, along),
                ),
              ),
            );
      return AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.scale(along, axial),
        AutoMovieEngineVector3.scale(away, lateral),
      );
    }
    let joint: IAutoMovieVector3 = at;
    let direction: IAutoMovieVector3 = distal(joint);
    if (share > 0) {
      joint = AutoMovieEngineVector3.subtract(
        at,
        AutoMovieEngineVector3.scale(direction, share * lower),
      );
      direction = distal(joint);
    }
    const value: IAutoMovieHumanLimbGoal = {
      point: AutoMovieEngineVector3.add(
        joint,
        AutoMovieEngineVector3.scale(direction, lower),
      ),
      bend: joint,
      ...placement,
    };
    return { ...observed, value };
  }
  const read: ReturnType<typeof prepareHumanReachGoalSample> = prepareHumanReachGoalSample<IAutoMovieVector3 | undefined>(
    frame, toward ?? ((): undefined => undefined), props.trace, place,
  );
  return { read, uses: least === undefined ? [] : [least.use] };
}
