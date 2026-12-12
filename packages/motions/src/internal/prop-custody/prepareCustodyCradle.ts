import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import {
  prepareAlignHumanHandSurface,
} from "../hand-kinematics/prepareAlignHumanHandSurface";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { humanHeldHold } from "../held-prop/humanHeldHold";
import { FORWARD } from "../reference-frames/FORWARD";
import { IDENTITY } from "../reference-frames/IDENTITY";
import { UP } from "../reference-frames/UP";
import { holdInfantBasis } from "../tasks/holdInfantBasis";
import { prepareHoldInfantCrook } from "../tasks/prepareHoldInfantCrook";
import { humanCustodyGrip } from "./humanCustodyGrip";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Lay the same cradling forearm as holdInfant under the model's nape.
 *
 * Keep the attachment in the displayed grip frame (three.js Object3D.attach,
 * src/core/Object3D.js at 55ac1a2b1c21705e768cac2d0542f48d7e69bd32).
 * Rock both wrist goals and their poles as one frame about the lead shoulder.
 */
export function prepareCustodyCradle<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.ICradle<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const side: AutoMovieHumanSide = props.crook;
  const other: AutoMovieHumanSide = side === "left" ? "right" : "left";
  const holding: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(
    context,
    side,
    props.prop,
  );
  if (!holding.success) return holding;
  const held: IAutoMovieMotionHumanHeld.IHeld = holding.value;
  const nape: IAutoMovieVector3 | undefined = held.affordances.find(
    (site) => site.id === "nape" || site.id === "crook",
  )?.frame.translation;
  if (nape === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: props.prop,
      reason: "the carried body declares no crook or nape site",
      fix: "give the body a nape contact site",
    }, context.offset);

  const time: number = props.phases.time(props.time);
  const end: number = props.phases.end;
  const sway: IAutoMovieMotionHumanCustody.ISway | undefined = props.sway;
  const period: ReturnType<typeof admitHumanNumericRange> | undefined = sway === undefined ? undefined : admitHumanNumericRange("sway.period", sway.period, {
    kind: "range", minimum: Number.MIN_VALUE, maximum: null, unit: "",
  });
  if (period?.success === false) return period;
  const bones: IAutoMovieResolvedBones = preparePoseBones(body, [
    `${side}UpperArm`,
    `${side}LowerArm`,
    `${side}Hand`,
    `${other}LowerArm`,
    `${other}Hand`,
  ])(entry.pose);
  const shoulder: IAutoMovieVector3 =
    bones[AutoMovieEngineBoneIndex[`${side}UpperArm`]]!.worldPosition;
  const yaw: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle(UP)(
    entry.posture.yaw,
  );
  const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    yaw,
    FORWARD,
  );
  const toward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    yaw,
    { x: side === "left" ? 1 : -1, y: 0, z: 0 },
  );
  const { elbow, wrist } = prepareHoldInfantCrook(body, side, "cradle")(
    shoulder,
    forward,
    toward,
  );
  const line: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(elbow, wrist),
  );
  const rotation: IAutoMovieQuaternion = holdInfantBasis(
    line,
    AutoMovieEngineVector3.add(UP, AutoMovieEngineVector3.scale(forward, -0.25)),
  );
  const origin: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    elbow,
    AutoMovieEngineQuaternion.rotateVector(rotation, nape),
  );
  const hand: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    rotation,
    AutoMovieEngineQuaternion.inverse(held.frame.rotation),
  );
  const grip: IAutoMovieMotionHumanHand.IFrame =
    humanHandPrepareOffset(body, side, "grip")();
  const original: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    wrist,
    AutoMovieEngineQuaternion.rotateVector(
      hand,
      AutoMovieEngineVector3.add(grip.point, held.frame.position),
    ),
  );
  const reposition: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(hand),
    AutoMovieEngineVector3.subtract(origin, original),
  );
  const back: IAutoMovieVector3 = held.affordances.find(
    (site) => site.id === "back",
  )?.frame.translation ?? AutoMovieEngineVector3.scale(nape, 0.55);
  const front: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    origin,
    AutoMovieEngineQuaternion.rotateVector(rotation, { ...back, z: -back.z }),
  );
  const palm: IAutoMovieMotionHumanHand.IFrame =
    humanHandPrepareOffset(body, other, "palm")();
  const support: IAutoMovieQuaternion = prepareAlignHumanHandSurface(palm)({
    normal: AutoMovieEngineQuaternion.rotateVector(rotation, {
      x: 0,
      y: 0,
      z: -1,
    }),
    forward: line,
  });
  const supportWrist: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    front,
    AutoMovieEngineQuaternion.rotateVector(support, palm.point),
  );
  const leadGoal: IGoal = {
    point: wrist,
    rotation: hand,
    bend: elbow,
    contact: grip.point,
  };
  const supportGoal: IGoal = {
    point: supportWrist,
    rotation: support,
    bend: AutoMovieEngineVector3.add(supportWrist, { x: 0, y: -0.2, z: 0 }),
    contact: palm.point,
  };
  const leadIn = prepareApproach(bones, side, leadGoal);
  const supportIn = prepareApproach(bones, other, supportGoal);
  const { share } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const shoulderToElbow: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    elbow,
    shoulder,
  );
  const radius: number = Math.hypot(shoulderToElbow.x, shoulderToElbow.z);
  const amplitude: ReturnType<typeof admitHumanNumericRange> | undefined = sway === undefined ? undefined : admitHumanNumericRange("sway.amplitude", sway.amplitude, {
    kind: "range", minimum: Number.MIN_VALUE, maximum: radius, unit: "m",
  });
  if (amplitude?.success === false) return amplitude;
  const angle: number = amplitude === undefined ? 0 : Math.asin(amplitude.value / radius) * 180 / Math.PI;
  const rate: number = period === undefined ? 0 : 2 * Math.PI / period.value;
  const approach: (t: number) => number = time === 0
    ? (): number => 1
    : (t: number): number => share(t / time);
  const turn = AutoMovieEngineQuaternion.prepareAxisAngle(UP);
  const swayLead = prepareSway(shoulder, leadGoal);
  const swaySupport = prepareSway(shoulder, supportGoal);

  const value: ReturnType<typeof prepareHumanPlan> = prepareHumanPlan(
    {
      end,
      events: [{ name: "held", time }],
      hands: [side, other],
      posture(t: number): IAutoMovieMotionHumanPosture {
        const rocking: IAutoMovieQuaternion = turn(
          angle * Math.sin(rate * Math.max(0, t - time)),
        );
        const u: number = approach(t);
        return {
          ...entry.posture,
          limbs: {
            ...entry.posture.limbs,
            [`${side}Arm`]: t < time ? leadIn(u) : swayLead(rocking),
            [`${other}Arm`]: t < time ? supportIn(u) : swaySupport(rocking),
          },
        };
      },
      contacts: [
        {
          ...humanCustodyGrip(side, props.prop, 0, 1),
          inHand(ratio: number): IAutoMovieRigidTransform {
            const u: number = approach(ratio * end);
            return {
              position: AutoMovieEngineVector3.scale(reposition, u),
              rotation: IDENTITY,
            };
          },
        },
        { ...humanCustodyGrip(other, props.prop, time / end, 1), kind: "bear" },
      ],
      holds: [humanHeldHold(context, held)],
    },
    {
      name: `cradle:${props.prop}`,
      start: 0,
      end,
      channels: ["leftArm", "rightArm"],
    },
  );
  return { success: true, value };
}

type IGoal = Required<Pick<IAutoMovieHumanLimbGoal, "point" | "bend" | "rotation" | "contact">>;

/** Prepare the wrist and elbow's minimum-jerk approach from their entry pose. */
function prepareApproach(
  bones: IAutoMovieResolvedBones,
  side: AutoMovieHumanSide,
  goal: IGoal,
): (u: number) => IGoal {
  const wrist = bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
  const elbow = bones[AutoMovieEngineBoneIndex[`${side}LowerArm`]]!;
  const point = AutoMovieEngineVector3.prepareLerp(
    wrist.worldPosition,
    goal.point,
  );
  const bend = AutoMovieEngineVector3.prepareLerp(
    elbow.worldPosition,
    goal.bend,
  );
  const rotation = AutoMovieEngineQuaternion.prepareSlerp(
    wrist.worldRotation,
    goal.rotation,
  );
  return (u: number): IGoal => ({
    point: point(u),
    bend: bend(u),
    rotation: rotation(u),
    contact: goal.contact,
  });
}

/** Precompute each fixed point in the shoulder's rocking frame. */
function prepareSway(
  shoulder: IAutoMovieVector3,
  goal: IGoal,
): (rotation: IAutoMovieQuaternion) => IGoal {
  const point: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    goal.point,
    shoulder,
  );
  const bend: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    goal.bend,
    shoulder,
  );
  return (rotation: IAutoMovieQuaternion): IGoal => {
    const at = AutoMovieEngineRigidTransform.preparePoint({
      position: shoulder,
      rotation,
    });
    return {
      point: at(point),
      bend: at(bend),
      rotation: AutoMovieEngineQuaternion.multiply(rotation, goal.rotation),
      contact: goal.contact,
    };
  };
}
