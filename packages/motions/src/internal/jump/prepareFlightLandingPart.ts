import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { humanPostureHeadingAngles } from "../body-kinematics/humanPostureHeadingAngles";
import { prepareHumanLegGoal } from "../limb-chain-placement/prepareHumanLegGoal";
import { prepareHumanLegReader } from "../limb-swivel/prepareHumanLegReader";
import { prepareStandRoot } from "../locomotion/prepareStandRoot";
import { prepareHipJoints } from "../rider-placement/equestrian/prepareHipJoints";
import type { IFlightLanding } from "./IFlightLanding";
import { JUMP_LANDING_HEEL_ROLL } from "./JUMP_LANDING_HEEL_ROLL";
import { admitFlightLegKeys } from "./admitFlightLegKeys";
import { prepareHumanPostureShort } from "./prepareHumanPostureShort";
import { refuseFlightLanding } from "./refuseFlightLanding";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Adapt the existing swing's cubic landing absorption and minimum-jerk rise. */
export function prepareFlightLandingPart(
  context: IAutoMovieMotionHumanActionContext,
  landing: IFlightLanding,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { start, end, clockEnd, posture, speed, feet, depth }: IFlightLanding = landing;
  const { body }: IAutoMovieMotionHumanActionContext = context;
  if (depth !== undefined) {
    const admitted = admitHumanNumericRange("depth", depth, {
      kind: "range", minimum: 0, maximum: 130, unit: "deg",
    });
    if (!admitted.success) return admitted;
  }
  const descent = admitHumanNumericRange("speed", speed, {
    kind: "range", minimum: 0, maximum: null, unit: "m/s",
  });
  if (!descent.success) return descent;
  const standing: IAutoMovieVector3 = prepareStandRoot(body)(
    { left: feet.left.ankle, right: feet.right.ankle },
    posture.yaw,
  );
  const hip: ReturnType<ReturnType<typeof prepareHipJoints>> = prepareHipJoints(body)(
    posture.root,
    humanPostureHeading(posture),
    posture.joints.hips,
  );
  let sink: number;
  if (depth === undefined) {
    // jumpLanding's ordinary absorption sits 0.12 hip heights below stance.
    sink = speed === 0 ? 0 : posture.root.y - standing.y + 0.12 * body.measure.hipHeight;
  } else {
    const short: ReturnType<ReturnType<typeof prepareHumanPostureShort>> = prepareHumanPostureShort(body)(
      depth,
    );
    sink = Math.max(short(hip.left, feet.left.ankle), short(hip.right, feet.right.ankle));
  }
  if (speed > 0 && sink <= 0)
    return refuseFlightLanding("depth", depth ?? sink, "the descent needs positive room to absorb touchdown", context.offset + start, posture.root);
  if (sink < 0) return refuseFlightLanding("depth", depth, "touchdown is already deeper than the requested knee flexion", context.offset + start, posture.root);
  const compression: number = speed === 0
    ? sink === 0
      ? 0
      : (end - start) / 2
    : (3 * sink) / speed;
  const lowest: number = start + compression;
  const recover = admitHumanNumericRange("end", end, {
    kind: "range", minimum: lowest, maximum: null, unit: "s", open: "minimum",
  });
  if (!recover.success) return recover;
  const ascentRate: number = 1 / (end - lowest);
  const compressionRate: number = compression === 0 ? 0 : 1 / compression;
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const down: IAutoMovieVector3 = {
    ...posture.root,
    y: posture.root.y - sink,
  };
  const rise: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    standing,
    down,
  );
  const left: ReturnType<typeof prepareHumanLegGoal> = prepareHumanLegGoal(
    body,
    "left",
    feet.left,
    true,
  );
  const right: ReturnType<typeof prepareHumanLegGoal> = prepareHumanLegGoal(
    body,
    "right",
    feet.right,
    true,
  );
  // A foot that touched on its ball lowers its heel about it over the roll, bearing on the ball.
  const roll: number = Math.min(JUMP_LANDING_HEEL_ROLL, end - start);
  const rollRate: number = 1 / roll;
  const rolling = (
    side: "left" | "right",
  ): ((posture: IAutoMovieMotionHumanPosture, t: number) => IAutoMovieHumanLimbGoal) | undefined => {
    const touch: IFlightLanding["feet"]["left"]["touch"] = feet[side].touch;
    if (touch === undefined) return undefined;
    const turn: ReturnType<typeof AutoMovieEngineQuaternion.prepareSlerp> =
      AutoMovieEngineQuaternion.prepareSlerp(
        touch.rotation,
        feet[side].rotation,
      );
    const goal: ReturnType<typeof prepareHumanLegReader> = prepareHumanLegReader(
      body,
      side,
      feet[side].rotation,
      true,
    );
    return (posed: IAutoMovieMotionHumanPosture, t: number): IAutoMovieHumanLimbGoal => {
      const rotation: IAutoMovieQuaternion = turn(
        share((t - start) * rollRate),
      );
      return goal(
        posed,
        AutoMovieEngineVector3.subtract(
          touch.contact,
          AutoMovieEngineQuaternion.rotateVector(rotation, touch.ball),
        ),
        rotation,
        true,
      );
    };
  };
  const leftRoll: ReturnType<typeof rolling> = rolling("left");
  const rightRoll: ReturnType<typeof rolling> = rolling("right");
  const heading: ReturnType<typeof AutoMovieEngineQuaternion.prepareSlerp> =
    AutoMovieEngineQuaternion.prepareSlerp(
      humanPostureHeading(posture),
      humanPostureHeading({ yaw: posture.yaw, pitch: 0, roll: 0 }),
    );
  function read(t: number): IAutoMovieMotionHumanPosture {
    const ascending: boolean = t >= lowest;
    const up: number = ascending ? share((t - lowest) * ascentRate) : 0;
    const u: number = ascending ? 1 : (t - start) * compressionRate;
    const drop: number = speed === 0 ? share(u) : 1 - (1 - u) ** 3;
    const posed: IAutoMovieMotionHumanPosture = {
      ...posture,
      ...humanPostureHeadingAngles(heading(up)),
      root: ascending
        ? AutoMovieEngineVector3.addScaled(down, rise, up)
        : { ...posture.root, y: posture.root.y - sink * drop },
    };
    const rolled: boolean = t < start + roll;
    return {
      ...posed,
      limbs: {
        leftLeg: rolled && leftRoll !== undefined
          ? leftRoll(posed, t)
          : left(posed),
        rightLeg: rolled && rightRoll !== undefined
          ? rightRoll(posed, t)
          : right(posed),
      },
    };
  }
  const admitted = admitFlightLegKeys(
    context,
    read,
    leftRoll === undefined && rightRoll === undefined
      ? [start, lowest, end]
      : [...new Set([start, start + roll, lowest, end])].sort((a, b) => a - b),
  );
  if (!admitted.success) return admitted;
  const name: string = `flightLanding:${start}:${end}`;
  const channels: IAutoMovieMotionHumanPreparedPosture["channels"] = [
    "root",
    "leftLeg",
    "rightLeg",
  ];
  const value = prepareHumanPart({
    tracks: [
      {
        type: "posture",
        name,
        slot: 0,
        start,
        end,
        over: true,
        channels,
        driven: channels,
        read,
      },
      { type: "goals", of: name, slot: 0, start, end },
    ],
    events: [
      { name: "touchdown", time: start },
      { name: "stood", time: end },
    ],
    contacts: (["left", "right"] as const).map((side) => ({
      part: `${side}Foot`,
      kind: "plant",
      start: start / clockEnd,
      end: end / clockEnd,
      support: { kind: "ground", height: feet[side].height },
    })),
    ends: { kind: "standing" },
  });
  return { success: true, value };
}
