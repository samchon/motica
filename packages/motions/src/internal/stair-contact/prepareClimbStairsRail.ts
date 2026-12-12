import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanSide,
  AutoMovieMotionHumanChannel,
  IAutoMovieAffordance,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanClimbStairs,
  IAutoMovieMotionHumanEvaluation,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readPreparedHumanPlan } from "../action-preparation/readPreparedHumanPlan";
import { AutoMovieMotionHumanSignature } from "../../audit/AutoMovieMotionHumanSignature";
import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import type { HumanArmJointTrajectoryReader } from "../arm-joint-tracks/HumanArmJointTrajectoryReader";
import type { IHumanArmJointTrajectoryCarrier } from "../arm-joint-tracks/IHumanArmJointTrajectoryCarrier";
import type { IHumanArmJointTrajectoryInput } from "../arm-joint-tracks/IHumanArmJointTrajectoryInput";
import { prepareHumanArmJointTrajectoryCarrier } from "../arm-joint-tracks/prepareHumanArmJointTrajectoryCarrier";
import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { prepareHumanArmTargetFromWrist } from "../arm-placement/prepareHumanArmTargetFromWrist";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import {
  prepareHumanHandTargetFrame,
} from "../hand-kinematics/prepareHumanHandTargetFrame";
import { prepareFrame as humanHandPrepareFrame } from "../hand-placement/human-hand/prepareFrame";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { type IClimbStairsRailLineLine } from "./IClimbStairsRailLineLine";
import { LOAD } from "./prepare-climb-stairs-rail/LOAD";
import { MISS } from "./prepare-climb-stairs-rail/MISS";
import { TRANSIT } from "./prepare-climb-stairs-rail/TRANSIT";
import { TRANSIT_SHARE } from "./prepare-climb-stairs-rail/TRANSIT_SHARE";
import { prepareClimbStairsRailLine } from "./prepareClimbStairsRailLine";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Carry a stance hand along a fixed rail on the stair's existing clock. The
 * hand closes on the named finite bar, slides along its axis while bearing and
 * releases before the final landing stance.
 * @param context The actor and its props.
 * @param stairs The unchanged tread and pelvis plan.
 * @param rail The rail affordance and hand that takes it.
 * @param subject The stair prop the flight belongs to, if named.
 * @returns The stair plan with a posed, verified rail support window.
 * If the rail is absent, moves or cannot be reached
 * during the braced part of the flight.
 */
export function prepareClimbStairsRail(
  context: IAutoMovieMotionHumanActionContext,
  stairs: IAutoMovieMotionHumanActionPlan,
  rail: IAutoMovieMotionHumanClimbStairs.IRail,
  subject: string | undefined,
  reader: IAutoMovieMotionHumanPropReader | undefined,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  function refuse(reason: string): ReturnType<typeof humanValidationFailure> {
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "rail.point",
      value: rail.point,
      reason,
      fix: "name a reachable fixed stair rail and stage the performer beside it",
    }]);
  }
  if (subject === undefined || reader === undefined)
    return refuse("a handrail needs the flight's prop subject");
  const bar: IAutoMovieAffordance | undefined = reader.prop.affordances?.find(
    (affordance: IAutoMovieAffordance): boolean =>
      affordance.id === rail.point && affordance.kind === "bar",
  );
  if (
    reader.prop.fixed !== true ||
    reader.prop.motion !== undefined ||
    reader.prop.hasArticulations === true ||
    bar?.length === undefined ||
    bar.length <= 0
  )
    return refuse(subject + " has no stationary bar " + rail.point);
  const model: IAutoMovieRigidTransform = reader.frame(context.offset);
  const line: IClimbStairsRailLineLine | null = prepareClimbStairsRailLine(
    model,
    { frame: bar.frame, aperture: bar.aperture, length: bar.length },
  );
  if (line === null)
    return refuse("the selected bar does not run along the flight");
  const along: IAutoMovieVector3 = line.along;
  const normal: IAutoMovieVector3 = line.normal;
  const toPoint: (root: IAutoMovieVector3) => IAutoMovieVector3 = line.point;
  const side: AutoMovieHumanSide = rail.hand;
  const left: boolean = side === "left";
  const arm: AutoMovieHumanLimb = left ? "leftArm" : "rightArm";
  const hand: "leftHand" | "rightHand" = left ? "leftHand" : "rightHand";
  const body: IAutoMovieMotionHumanBody = context.body;
  const place: ReturnType<typeof prepareHumanHandTargetFrame> =
    prepareHumanHandTargetFrame(body, side, normal, {
      surface: "grip",
      shape: "relaxed",
      forward: left ? AutoMovieEngineVector3.scale(along, -1) : along,
    });
  const target: ReturnType<typeof prepareHumanArmTargetFromWrist> =
    prepareHumanArmTargetFromWrist(
      humanHandPrepareOffset(body, side, "grip")().point,
    );
  const bend: ReturnType<typeof AutoMovieMotionHumanBend.prepareArm> =
    AutoMovieMotionHumanBend.prepareArm(body, side, "hang");
  const angles: IAutoMovieMotionHumanArmAngles.IAngles =
    prepareHumanArmAnglesAngles(side)(context.entry.pose);
  const entry: IHumanArmJointTrajectoryInput["held"] = left
    ? { left: angles }
    : { right: angles };
  const sides: readonly AutoMovieHumanSide[] = [side];

  const duration: number = stairs.end;
  const transit: number = Math.min(TRANSIT, duration * TRANSIT_SHARE);
  const release: number = duration - transit;
  const ease: (u: number) => number =
    AutoMovieEngineMotionSampling.prepareMinimumJerk().share;
  // The arm on the rail at a second the stairs' posture is given at.
  function gripped(
    t: number,
    bodyPose: IAutoMovieMotionHumanPosture,
    point: IAutoMovieVector3 = toPoint(bodyPose.root),
  ): IHumanArmJointTrajectoryInput {
    const goal: IAutoMovieHumanLimbGoal = target(
      place(bodyPose).place(point),
      bend(bodyPose),
    );
    const weight: number = Math.min(1, t / transit, (duration - t) / transit);
    const held: IAutoMovieHumanLimbGoal =
      weight === 1 ? { ...goal, planted: true } : goal;
    return {
      posture: {
        ...bodyPose,
        limbs: {
          ...bodyPose.limbs,
          ...(left ? { leftArm: held } : { rightArm: held }),
        },
      },
      sides,
      held: entry,
      weight: ease(weight),
      planned: bodyPose,
    };
  }
  function carries(t: number): boolean {
    return 0 < t && t < duration;
  }

  const carrier: IHumanArmJointTrajectoryCarrier =
    prepareHumanArmJointTrajectoryCarrier(body);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const pose: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
  const grip: ReturnType<typeof humanHandPrepareFrame> =
    humanHandPrepareFrame(body, side, "grip");
  const miss: number = Math.max(
    0,
    ...Array.from(
      new Set([...AutoMovieMotionHumanSignature.times(transit, release), release]),
      (t: number): number => {
        const bodyPose: IAutoMovieMotionHumanPosture = stairs.posture(t);
        const point: IAutoMovieVector3 = toPoint(bodyPose.root);
        const observed: IAutoMovieMotionHumanPosture = carries(t)
          ? carrier.carry(gripped(t, bodyPose, point))
          : bodyPose;
        return AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(
            grip(pose(resolve(observed).pose)).point,
            point,
          ),
        );
      },
    ),
  );
  if (miss > MISS)
    return humanValidationFailure(context, [{
      kind: "reach",
      axis: "rail.point",
      value: rail.point,
      feasible: { kind: "range", minimum: 0, maximum: MISS, unit: "m" },
      reason:
        "the displayed grip misses " +
        rail.point +
        " by " +
        miss.toFixed(3) +
        " m",
      fix: "stage the performer nearer the named rail or choose a nearer grip",
    }]);
  // The carry, solved at knots from the plan's own posture over the grip's two
  // transits, the stretches the arm is carried on.
  const read: HumanArmJointTrajectoryReader = carrier.prepare(
    [
      [0, transit],
      [release, duration],
    ],
    (t: number): IHumanArmJointTrajectoryInput | undefined =>
      carries(t) ? gripped(t, stairs.posture(t)) : undefined,
    (t: number): IAutoMovieMotionHumanPosture => stairs.posture(t),
  );
  function prepareRead(
    posture: IAutoMovieMotionHumanActionPlan.Read,
  ): IAutoMovieMotionHumanActionPlan.Read {
    return (
      t: number,
      projection?: IAutoMovieMotionHumanPosture.Projection,
      evaluation?: IAutoMovieMotionHumanEvaluation,
    ): IAutoMovieMotionHumanPosture => {
      const bodyPose: IAutoMovieMotionHumanPosture = posture(
        t,
        projection,
        evaluation,
      );
      if (!carries(t)) return bodyPose;
      const input: IHumanArmJointTrajectoryInput = gripped(t, bodyPose);
      return read(t, input.posture, input.weight);
    };
  }
  function preparePlan(
    plan: IAutoMovieMotionHumanActionPlan,
    railSubject: string,
  ): IAutoMovieMotionHumanActionPlan {
    const { prepare, preparePosture, ...source } = plan;
    return {
      ...source,
      posture: prepareRead(plan.posture),
      preparePosture: (
        channels: readonly AutoMovieMotionHumanChannel[],
      ): IAutoMovieMotionHumanActionPlan.Read => {
        const posture: IAutoMovieMotionHumanActionPlan.Read =
          preparePosture?.call(plan, channels) ?? plan.posture;
        return channels.includes(arm) ? prepareRead(posture) : posture;
      },
      ...(prepare === undefined
        ? {}
        : {
            prepare: (): ReturnType<typeof readPreparedHumanPlan> => {
              const settled: ReturnType<typeof readPreparedHumanPlan> = readPreparedHumanPlan(plan);
              return settled.success
                ? { ...settled, value: preparePlan(settled.value, railSubject) }
                : settled;
            },
          }),
      yields: plan.yields?.filter(
        (channel) => channel !== arm && channel !== hand,
      ) ?? [
        "head",
        left ? "rightArm" : "leftArm",
        left ? "rightHand" : "leftHand",
      ],
      events: [
        ...plan.events,
        { name: "railContact", time: transit },
        { name: "railRelease", time: release },
      ].sort((a, b) => a.time - b.time),
      contacts: [
        ...plan.contacts,
        {
          part: hand,
          kind: "grip",
          support: { kind: "prop", subject: railSubject, carries: false },
          start: transit / duration,
          end: release / duration,
          load: LOAD,
        },
      ],
    };
  }
  return { success: true, value: preparePlan(stairs, subject) };
}
