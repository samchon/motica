import {
  AutoMovieEngineGravity,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineRomTolerance,
} from "@automovie/engine";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanJump,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_STEP } from "../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import type { HumanArmSwingAngles } from "../arm-trajectory/swing/HumanArmSwingAngles";
import { prepareLowerHumanPosture } from "../body-kinematics/prepareLowerHumanPosture";
import { prepareRangeSteppingFootPitch } from "../locomotion/prepareRangeSteppingFootPitch";
import { readMotionManner } from "../phase-clock/readMotionManner";
import { prepareHumanSampledTrajectory } from "../posture-curves/sampling/prepareHumanSampledTrajectory";
import type { IFitJumpAbsorptionPath } from "./IFitJumpAbsorptionPath";
import type { IJumpAirborneShape } from "./IJumpAirborneShape";
import type { IJumpPhasesScope } from "./IJumpPhasesScope";
import type { IJumpPushProps } from "./IJumpPushProps";
import { JUMP_JOINTS_LANDING } from "./JUMP_JOINTS_LANDING";
import { prepareFitJumpAbsorption } from "./prepareFitJumpAbsorption";
import { prepareJumpGroundPosture } from "./prepareJumpGroundPosture";
import { prepareJumpGroundPostureTrajectory } from "./prepareJumpGroundPostureTrajectory";
import { prepareJumpJoints } from "./prepareJumpJoints";
import { prepareJumpPath } from "./prepareJumpPath";
import { prepareJumpPosture } from "./prepareJumpPosture";
import { prepareJumpPush } from "./prepareJumpPush";
import { prepareJumpPushPosture } from "./prepareJumpPushPosture";
import { prepareJumpTouchdownRotation } from "./prepareJumpTouchdownRotation";

/**
 * A jump's timed phases and its plan (`jump.plan`): the push, the flight, the
 * absorption and the rise retimed by the manner, the events and contacts, the
 * push-off from the entry's own values and rates, the absorption and rise
 * paths, the ground postures before and after the flight, and the prepared
 * airborne posture. Read from the plan's context, take-off, landing and
 * flight.
 * Parameter scope: What the plan's phases are built from.
 * Returns: The plan or the touchdown finding that prevents it.
 */
export function jumpPhases(
  scope: IJumpPhasesScope,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const {
    context,
    PUSH,
    ABSORB,
    RISE,
    body,
    model,
    entry,
    root0,
    v0,
    takeoff,
    reaching,
    support,
    supportHeading,
    supportPitch,
    heel,
    ball,
    upright,
    heading,
    tuck,
    knee,
    rootT,
    landing,
    landingKnee,
    landingYaw,
    landingContact,
    landingHeading,
    headingChange,
    rise,
    rootS,
    comT,
    caught,
    caughtEnds,
    caughtCentre,
    vy,
    T,
    launch,
    land,
  }: IJumpPhasesScope = scope;
  // A manner retimes what the performer does, not the flight gravity fixes.
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(context, context.params.manner);
  if (!manner.success) return manner;
  const tempo: number = manner.value.tempo;
  const P: number = PUSH * tempo;
  const absorb: number = ABSORB * tempo;
  const rising: number = RISE * tempo;
  const touchdown: number = P + T;
  const settled: number = touchdown + absorb;
  const end: number = settled + rising;
  const bearing: IAutoMovieMotionHumanContactWindow["support"] =
    context.params.on === undefined
      ? { kind: "ground" }
      : { kind: "prop", subject: context.params.on };
  const events: IAutoMovieMotionEvent[] = [
    { name: "takeoff", time: P },
    {
      name: "apex",
      time: (P + vy / AutoMovieEngineGravity.STANDARD),
    },
    { name: "touchdown", time: touchdown },
    { name: "settled", time: settled },
  ];
  const contacts: IAutoMovieMotionHumanContactWindow[] = [
    {
      part: `${takeoff}Foot`,
      kind: "plant",
      start: 0,
      end: P / end,
      support: { kind: "ground" },
    },
    {
      part: "leftFoot",
      kind: "plant",
      start: touchdown / end,
      end: 1,
      support: bearing,
    },
    {
      part: "rightFoot",
      kind: "plant",
      start: touchdown / end,
      end: 1,
      support: bearing,
    },
  ];

  const pushRoot: (t: number) => IAutoMovieVector3 = prepareJumpPath(
    root0,
    v0,
    rootT,
    launch,
    P,
    entry.acceleration,
  );
  // The push-off: the pelvis, the heading, the take-off foot's rocker and
  // the reaching leg, each from the entry's own value and rate.
  const pushProps: IJumpPushProps = {
    body,
    entry,
    takeoff,
    reaching,
    support,
    supportHeading,
    supportPitch,
    heel,
    ball,
    upright,
    heading,
    push: P,
    tuck,
    rootAt: pushRoot,
    knee,
  };
  const push: (t: number) => IAutoMovieMotionHumanPosture =
    prepareJumpPushPosture(pushProps, prepareJumpPush(pushProps));
  const joints: ReturnType<typeof prepareJumpJoints> = prepareJumpJoints(
    body,
    upright.joints,
  );
  const lower: ReturnType<ReturnType<typeof prepareLowerHumanPosture>> =
    prepareLowerHumanPosture(body)();
  // The reaching foot's heel rise over the push, the one search of a push
  // read, solved at knots AutoKnots places to the rise's tolerance
  // (`jumpPushRocker.TOLERANCE`) and read between them from a knot trajectory.
  const pitchOf: ReturnType<typeof prepareRangeSteppingFootPitch> =
    prepareRangeSteppingFootPitch(body, reaching);
  const reachingPitches: (t: number) => number[] =
    prepareHumanSampledTrajectory({
      start: 0,
      end: P,
      sample: (t: number): number[] => [pitchOf(push(t))],
      tolerance: { kind: "absolute", absolute: AutoMovieEngineRomTolerance },
      step: HUMAN_ARM_TRAJECTORY_STEP,
    });
  const reachingPitch: (t: number) => number = (t: number): number =>
    reachingPitches(t)[0]!;
  const shape: IJumpAirborneShape = {
    body,
    takeoff,
    heading,
    start: caughtEnds.start,
    end: caughtEnds.end,
  };
  const minimumJerk: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const leftKnee: ReturnType<typeof landingKnee> = landingKnee(
    "left",
    landingYaw.left,
  );
  const rightKnee: ReturnType<typeof landingKnee> = landingKnee(
    "right",
    landingYaw.right,
  );
  /**
   * The actual current landing demands before swing clearance, at a time, of a
   * root.
   */
  function landingAt(
    t: number,
  ): (root: IAutoMovieVector3) => IAutoMovieMotionHumanPosture {
    const arms: number =
      JUMP_JOINTS_LANDING *
      (1 - minimumJerk.share((t - touchdown) / (absorb + rising)));
    const table: IAutoMovieMotionHumanPosture["joints"] = joints(arms, arms);
    return (root: IAutoMovieVector3): IAutoMovieMotionHumanPosture =>
      lower({
        root,
        yaw: landingHeading,
        pitch: 0,
        roll: 0,
        joints: { ...table },
        limbs: {
          leftLeg: {
            point: landing.left.ankle,
            rotation: landing.left.rotation,
            bend: leftKnee(root),
            planted: true,
            contact: { ...landingContact.left },
          },
          rightLeg: {
            point: landing.right.ankle,
            rotation: landing.right.rotation,
            bend: rightKnee(root),
            planted: true,
            contact: { ...landingContact.right },
          },
        },
      });
  }
  const rotation: IAutoMovieMotionHumanJump.IParams["rotation"] =
    context.params.rotation;
  const rotates: boolean =
    (rotation?.somersault ?? 0) !== 0 || (rotation?.twist ?? 0) !== 0;
  const absorption: IFitJumpAbsorptionPath =
    rotates && rise === 0
      ? prepareFitJumpAbsorption(body, caught, land, absorb, (local: number) =>
          landingAt(touchdown + local),
        )
      : { root: caught.absorbed, acceleration: 0 };
  const absorbRoot: (t: number) => IAutoMovieVector3 = prepareJumpPath(
    caught.touched,
    land,
    absorption.root,
    { x: 0, y: 0, z: 0 },
    absorb,
    { x: 0, y: absorption.acceleration, z: 0 },
  );
  const riseRoot: (t: number) => IAutoMovieVector3 = prepareJumpPath(
    absorption.root,
    { x: 0, y: 0, z: 0 },
    rootS,
    { x: 0, y: 0, z: 0 },
    rising,
  );
  /**
   * Read the current ground posture on the settled landing path.
   */
  function landingDemand(t: number): IAutoMovieMotionHumanPosture {
    return landingAt(t)(
      t < settled ? absorbRoot(t - touchdown) : riseRoot(t - settled),
    );
  }
  const pushArms: (t: number) => HumanArmSwingAngles =
    prepareJumpGroundPostureTrajectory(
      body,
      0,
      P,
      reaching,
      push,
      reachingPitch,
    );
  const landingArms: (t: number) => HumanArmSwingAngles =
    prepareJumpGroundPostureTrajectory(
      body,
      touchdown,
      end,
      "landing",
      landingDemand,
    );
  const pushGround: ReturnType<typeof prepareJumpGroundPosture> =
    prepareJumpGroundPosture(body, reaching);
  const landingGround: ReturnType<typeof prepareJumpGroundPosture> =
    prepareJumpGroundPosture(body, "landing");
  function pushing(t: number): IAutoMovieMotionHumanPosture {
    return pushGround(push(t), reachingPitch(t), pushArms(t));
  }
  function landed(t: number): IAutoMovieMotionHumanPosture {
    return landingGround(landingDemand(t), undefined, landingArms(t));
  }
  const touchdownRequirement: IAutoMovieMotionHumanFlight.ITouchdown | undefined =
    rotates
      ? prepareJumpTouchdownRotation(
          body,
          caught,
          caughtCentre,
          headingChange,
          context.subject,
          context.offset + touchdown,
        )
      : undefined;
  const prepared: ReturnType<typeof prepareJumpPosture> = prepareJumpPosture(
    body,
    model,
    shape,
    {
      takeoff: P,
      touchdown,
      end,
      flightEnd: T,
      centre: comT,
      launch,
      settled,
    },
    rotation,
    { pushing, landed },
    touchdownRequirement,
  );
  if (!prepared.success) return prepared;
  // The takeoff impulse and landing absorption end at settled. The remaining
  // ascent follows the authored return curve from zero velocity.
  return {
    ...prepared,
    value: {
      end,
      events,
      contacts,
      physicalWindow: { start: 0, end: settled },
      ...prepared.value.declared,
      posture: prepared.value.posture,
    },
  };
}
