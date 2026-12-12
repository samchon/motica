import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPlan } from "../../action-preparation/IHumanPlan";
import { HumanHandShape } from "../../hand-kinematics/presets/HumanHandShape";
import { preparePlace as humanHandPreparePlace } from "../../hand-placement/human-hand/preparePlace";
import { prepareRotation } from "../../hand-placement/human-hand/prepareRotation";
import { DOWN } from "../../reference-frames/DOWN";
import { prepareMixHumanPosture } from "../../rider-placement/equestrian/prepareMixHumanPosture";
import { HUMAN_CRAB_WALK_SHAPES } from "./HUMAN_CRAB_WALK_SHAPES";
import { HUMAN_CRAB_WALK_SKIN } from "./HUMAN_CRAB_WALK_SKIN";
import type { ICrabWalkClock } from "./ICrabWalkClock";
import type { ICrabWalkRoute } from "./ICrabWalkRoute";
import type { ILimb } from "./ILimb";
import type { IShape } from "./IShape";
import { crabWalkBoundsArch } from "./crabWalkBoundsArch";
import { measureCrabWalkRoute } from "./measureCrabWalkRoute";
import { planCrabWalkContacts } from "./planCrabWalkContacts";
import { prepareCrabWalkBoundsHeight } from "./prepareCrabWalkBoundsHeight";
import { prepareCrabWalkClock } from "./prepareCrabWalkClock";
import { prepareCrabWalkStep } from "./prepareCrabWalkStep";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/**
 * Plan a crab walk.
 * Parameter context: The action's context.
 * Returns: The plan.
 * On `height` outside what the limbs can hold, on `to`
 * for a non-finite travel, and on `backbend` for a spine that cannot arch
 * that far.
 */
export function planHumanCrabWalk<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  params: IAutoMovieMotionHumanBase.ICrabWalk<Instant>,
  measuredRoute?: ICrabWalkRoute,
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const start: number = params.phases.time(params.start);
  const settled: number = params.phases.time(params.settled);
  const arrived: number = params.phases.time(params.arrived);
  if (settled <= start || arrived <= settled)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "arrived",
      value: params.arrived,
      reason: "the settle and travel need two successive nonempty windows",
      fix: "name distinct opening, settled and arrival instants in order",
    }], start);
  const stature: number = body.measure.stature;
  const route: ICrabWalkRoute = measuredRoute ?? measureCrabWalkRoute(params.to, stature);
  const raised: ReturnType<ReturnType<typeof prepareCrabWalkBoundsHeight>> = prepareCrabWalkBoundsHeight(body.measure)(
    params.height ?? 0.22,
  );
  if (!raised.success) return raised;
  const height: number = raised.value;
  const to: IAutoMovieVector3 = params.to;
  const shape: IShape =
    params.backbend === true
      ? HUMAN_CRAB_WALK_SHAPES.backbend
      : HUMAN_CRAB_WALK_SHAPES.plain;
  const arch: ReturnType<typeof crabWalkBoundsArch> = crabWalkBoundsArch(
    body,
    shape.arch,
  );
  if (!arch.success) return arch;
  const arched: IAutoMovieMotionHumanPosture["joints"] = arch.value;

  // The travel in the world, and the heading the body takes: the feet lead
  // along it, or the head does.
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const aboutUp: (angle: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
  const turn: IAutoMovieQuaternion = aboutUp(entry.yaw);
  const travel: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    turn,
    {
      x: to.x,
      y: 0,
      z: to.z,
    },
  );
  const { distance } = route;
  const along: IAutoMovieVector3 =
    distance > 1e-9
      ? AutoMovieEngineVector3.scale(travel, 1 / distance)
      : AutoMovieEngineQuaternion.rotateVector(turn, { x: 0, y: 0, z: 1 });
  const ahead: IAutoMovieVector3 =
    params.lead === "head" ? AutoMovieEngineVector3.scale(along, -1) : along;
  const yaw: number = (Math.atan2(ahead.x, ahead.z) * 180) / Math.PI;
  const facing: IAutoMovieQuaternion = aboutUp(yaw);
  function frame(local: IAutoMovieVector3): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(facing, local);
  }

  // The root, at the feet's level, placed so the pitched body's hips sit
  // at the authored height over the pelvis's place.
  const radians: number = (shape.pitch * Math.PI) / 180;
  const hip: number = body.measure.hipHeight;
  const pelvis: IAutoMovieVector3 = {
    x: entry.root.x,
    y: height,
    z: entry.root.z,
  };
  const rootHeight: number = height - hip * Math.cos(radians);
  const rootOffset: IAutoMovieVector3 = frame({
    x: 0,
    y: 0,
    z: -hip * Math.sin(radians),
  });

  // The four ends' stances: the feet ahead of the hips, the hands behind
  // the shoulders, each a little wider than its girdle.
  const ankle: number =
    body.rest[AutoMovieEngineBoneIndex.leftFoot]?.y ?? 0.08 * (stature / 1.75);
  const palm: number = HUMAN_CRAB_WALK_SKIN;
  const trunk: number =
    (body.rest[AutoMovieEngineBoneIndex.leftUpperArm]?.y ??
      hip + 0.3 * stature) -
    (body.rest[AutoMovieEngineBoneIndex.hips]?.y ?? hip);
  // The hands sit well behind the shoulders, so the forearms incline and
  // the wrists extend within their range to lay the palms flat.
  const shoulderBack: number = trunk * Math.sin(-radians) + 0.15 * stature;
  const feetAhead: number = 0.32 * stature;
  const rightHandLimb: ILimb = {
    part: "rightHand",
    phase: 0,
    stance: {
      x: -1.2 * body.measure.shoulderHalfWidth,
      y: palm,
      z: -shoulderBack,
    },
    bend: { x: -0.1, y: 0.25, z: -0.15 },
  };
  const leftFootLimb: ILimb = {
    part: "leftFoot",
    phase: 0,
    stance: { x: 1.3 * body.measure.hipHalfWidth, y: ankle, z: feetAhead },
    bend: { x: 0.05, y: 0.5, z: -0.1 },
  };
  const leftHandLimb: ILimb = {
    part: "leftHand",
    phase: 0.5,
    stance: {
      x: 1.2 * body.measure.shoulderHalfWidth,
      y: palm,
      z: -shoulderBack,
    },
    bend: { x: 0.1, y: 0.25, z: -0.15 },
  };
  const rightFootLimb: ILimb = {
    part: "rightFoot",
    phase: 0.5,
    stance: { x: -1.3 * body.measure.hipHalfWidth, y: ankle, z: feetAhead },
    bend: { x: -0.05, y: 0.5, z: -0.1 },
  };

  // The strides and the clock.
  const clock: ICrabWalkClock = prepareCrabWalkClock(route, {
    settled,
    arrived,
    end: params.phases.end,
    ratio: params.phases.ratio(params.settled, params.arrived),
  });
  const cycles: number = clock.cycles;
  const stride: number = clock.stride;
  const end: number = clock.end;
  const floor: IAutoMovieVector3 = { x: pelvis.x, y: 0, z: pelvis.z };
  // One limb's goal at the time and the travel's progress, cycles.
  function prepareLimb(
    limb: ILimb,
  ): (t: number, progress: number) => IAutoMovieHumanLimbGoal {
    const step: ReturnType<typeof prepareCrabWalkStep> =
      prepareCrabWalkStep(clock, limb.phase);
    const stance: IAutoMovieVector3 = frame(limb.stance);
    const bend: IAutoMovieVector3 = frame(limb.bend);
    const hand =
      limb.part === "leftHand"
        ? "left"
        : limb.part === "rightHand"
          ? "right"
          : undefined;
    const wrist: IAutoMovieMotionHumanHand.IWrist | undefined =
      hand === undefined
        ? undefined
        : humanHandPreparePlace(
            body,
            hand,
            "palm",
            "flat",
          )(
            { x: 0, y: 0, z: 0 },
            prepareRotation(hand)({ fingers: ahead, palm: DOWN }),
          );
    const rotation: IAutoMovieQuaternion = wrist?.rotation ?? facing;
    return (t: number, progress: number): IAutoMovieHumanLimbGoal => {
      const [walked, lift] = step(progress);
      const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.add(
          floor,
          AutoMovieEngineVector3.scale(along, walked * stride),
        ),
        AutoMovieEngineVector3.add(stance, { x: 0, y: lift, z: 0 }),
      );
      const endpoint: IAutoMovieVector3 =
        wrist === undefined
          ? point
          : AutoMovieEngineVector3.add(point, wrist.point);
      return {
        point: endpoint,
        rotation,
        bend: AutoMovieEngineVector3.add(endpoint, bend),
        // An end bears only once the body has settled onto its supports.
        planted: lift === 0 && t >= settled,
      };
    };
  }
  const rightArm: ReturnType<typeof prepareLimb> = prepareLimb(rightHandLimb);
  const leftLeg: ReturnType<typeof prepareLimb> = prepareLimb(leftFootLimb);
  const leftArm: ReturnType<typeof prepareLimb> = prepareLimb(leftHandLimb);
  const rightLeg: ReturnType<typeof prepareLimb> = prepareLimb(rightFootLimb);
  const joints: IAutoMovieMotionHumanPosture["joints"] = {
    ...HumanHandShape("left", "flat"),
    ...HumanHandShape("right", "flat"),
    ...arched,
    neck: [shape.neck, 0, 0],
  };
  function crawl(t: number): IAutoMovieMotionHumanPosture {
    const progress: number = clock.progress(t);
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      pelvis,
      AutoMovieEngineVector3.scale(along, (progress / cycles) * distance),
    );
    return {
      root: AutoMovieEngineVector3.add(
        { x: centre.x, y: rootHeight, z: centre.z },
        rootOffset,
      ),
      yaw,
      pitch: shape.pitch,
      roll: 0,
      joints: { ...joints },
      limbs: {
        rightArm: rightArm(t, progress),
        leftLeg: leftLeg(t, progress),
        leftArm: leftArm(t, progress),
        rightLeg: rightLeg(t, progress),
      },
    };
  }

  // The contacts: each end bears between its swings.
  const contacts: IAutoMovieMotionHumanContactWindow[] = planCrabWalkContacts(
    clock,
    [rightHandLimb, leftFootLimb, leftHandLimb, rightFootLimb],
  );
  const ready: IAutoMovieMotionHumanPosture = crawl(settled);
  const mix: ReturnType<typeof prepareMixHumanPosture> =
    prepareMixHumanPosture(entry, ready);
  const entering: (t: number) => number = params.phases.ratio(
    params.start,
    params.settled,
  );
  const value: IHumanPlan = {
    end,
    events: [],
    contacts,
    posture: (t: number): IAutoMovieMotionHumanPosture => {
      const held: number = Math.min(end, Math.max(0, t));
      if (held >= settled) return crawl(held);
      return mix(entering(held));
    },
  };
  return { success: true, value };
}
