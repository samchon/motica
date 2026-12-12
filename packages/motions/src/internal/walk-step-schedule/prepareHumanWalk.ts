import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedRoot,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanStep,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeadingAngles } from "../body-kinematics/humanPostureHeadingAngles";
import { walkCarriage } from "../locomotion/walkCarriage";
import { orderHumanTracks } from "../part-composition/orderHumanTracks";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanKeyReader } from "../prepared-tracks/prepareHumanKeyReader";
import { WALK_FOOT_LEAVING_PITCH as LEAVING } from "../walk-foot-contacts/WALK_FOOT_LEAVING_PITCH";
import { WALK_FOOT_RISING_PITCH as RISING } from "../walk-foot-contacts/WALK_FOOT_RISING_PITCH";
import { preparePlacePreparedBone } from "../prepared-track-sampling/preparePlacePreparedBone";
import { prepareReadPreparedRotation } from "../prepared-track-sampling/prepareReadPreparedRotation";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import type { IHumanLegKey } from "../prepared-tracks/IHumanLegKey";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import { prepareHumanLegTrack } from "../prepared-tracks/prepareHumanLegTrack";
import type { IHumanWalkFootKey } from "../walk-foot-contacts/IHumanWalkFootKey";
import { prepareKeyHumanWalkFoot } from "../walk-foot-contacts/prepareKeyHumanWalkFoot";
import type { IHumanWalkPlan } from "../walk-footprints/IHumanWalkPlan";
import type { IHumanWalkStep } from "../walk-footprints/IHumanWalkStep";
import { type IWalkReachGround } from "../walking-terrain/IWalkReachGround";
import { type IHumanWalkFootTracks } from "./IHumanWalkFootTracks";
import { arm } from "./prepare-human-walk/arm";
import { plants } from "./prepare-human-walk/plants";
import { reachableRoot } from "./prepare-human-walk/reachableRoot";
import { root } from "./prepare-human-walk/root";
import { prepareHumanWalkFootTracks } from "./prepareHumanWalkFootTracks";

/**
 * Prepare the tracks and bearing windows of a walk on its planned prints.
 *
 * The root goes between the feet and the arms counter the legs. A foot's
 * native position, rotation and toe curves come from one path. Its contact
 * windows expose the same heel and toe that path holds on the ground. At
 * playback the legs close on their ankles in closed form, with the swivel
 * prepared against the foot's heading and the pelvis that carries the leg.
 *
 * @param context The occurrence's context.
 * @param plan The footfalls.
 * @param arms The arms' swing and the elbows' spread.
 * @param start The action second when the first foot leaves.
 * @param duration The action's length in seconds.
 * @returns The native walk tracks, named events and bearing windows.
 */
export function prepareHumanWalk(
  context: IAutoMovieMotionHumanActionContext,
  plan: IHumanWalkPlan,
  arms: Pick<IAutoMovieMotionHumanStep.IMeasureLocomote, "armSwing" | "elbows">,
  start: number,
  duration: number,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const end: number = duration;
  // Each positive push interval uses the same normalized toe roll, on either foot.
  const middle: number = 0.5;
  const rate: number = (LEAVING - RISING) / (1 - middle);
  const pitch: ReturnType<typeof prepareHumanKeyReader> | undefined =
    plan.steps.some((step: IHumanWalkStep): boolean => step.lifts > 0)
      ? prepareHumanKeyReader({
          type: "scalar",
          keys: [
            { type: "stop", time: 0, value: 0 },
            { type: "pass", time: middle, value: RISING },
            { type: "velocity", time: 1, value: LEAVING, velocity: rate },
          ],
        }, context)
      : undefined;
  if (pitch?.success === false) return pitch;
  const roll: ((t: number) => readonly number[]) | undefined = pitch?.value;
  const left: readonly IHumanWalkFootKey[] = prepareKeyHumanWalkFoot(
    context.body,
    "left",
  )(plan);
  const right: readonly IHumanWalkFootKey[] = prepareKeyHumanWalkFoot(
    context.body,
    "right",
  )(plan);
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const planned: IAutoMovieMotionHumanPreparedRoot = root(
    context,
    plan,
    left,
    right,
    start,
    end,
  );
  const position: ReturnType<typeof prepareReadPreparedVector> =
    prepareReadPreparedVector(planned.position);
  const rotation: ReturnType<typeof prepareReadPreparedRotation> =
    prepareReadPreparedRotation(planned.rotation);
  function prepareHip(
    side: AutoMovieHumanSide,
  ): (t: number) => IAutoMovieVector3 {
    const { position: local } = preparePlacePreparedBone(
      body,
      `${side}UpperLeg`,
    )({
      ...context.entry.posture,
      root: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
    });
    return (t: number): IAutoMovieVector3 =>
      AutoMovieEngineVector3.add(
        position(t),
        AutoMovieEngineQuaternion.rotateVector(rotation(t), local),
      );
  }
  const leftHip: (t: number) => IAutoMovieVector3 = prepareHip("left");
  const rightHip: (t: number) => IAutoMovieVector3 = prepareHip("right");
  function swingPelvis(time: number): Pick<IWalkReachGround, "yaw" | "hips" | "pelvis"> {
    const t: number = start + time;
    const pelvis: IAutoMovieRigidTransform["rotation"] = rotation(t);
    return {
      yaw: humanPostureHeadingAngles(pelvis).yaw,
      pelvis,
      hips: {
        get left(): IAutoMovieVector3 {
          return leftHip(t);
        },
        get right(): IAutoMovieVector3 {
          return rightHip(t);
        },
      },
    };
  }
  function foot(
    side: AutoMovieHumanSide,
    hip: (t: number) => IAutoMovieVector3,
  ): IHumanWalkFootTracks {
    return prepareHumanWalkFootTracks(body, side, roll, rate)(
      plan,
      (time: number): IAutoMovieVector3 => hip(start + time),
      swingPelvis,
      start,
      end,
    );
  }
  const leftFoot: IHumanWalkFootTracks = foot("left", leftHip);
  const rightFoot: IHumanWalkFootTracks = foot("right", rightHip);
  const trunk: IAutoMovieMotionHumanPreparedRoot = reachableRoot(
    body,
    plan,
    planned,
    position,
    [leftHip, rightHip],
    [leftFoot, rightFoot],
  );
  const lowered: ReturnType<typeof prepareReadPreparedVector> =
    prepareReadPreparedVector(trunk.position);
  function sided(
    side: AutoMovieHumanSide,
    bone: "leftToes" | "rightToes",
    keys: readonly IHumanWalkFootKey[],
    walk: IHumanWalkFootTracks,
  ): IAutoMovieMotionHumanPreparedTrack[] {
    const parent: IAutoMovieRigidTransform = preparePlacePreparedBone(
      body,
      body.chains[`${side}Leg`]!.parent!,
    )({
      ...context.entry.posture,
      root: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
    });
    return [
      prepareHumanLegTrack(
        context,
        {
          side,
          keys: keys.map(
            (key: IHumanWalkFootKey): IHumanLegKey => ({
              type: key.type,
              time: start + key.time,
              ankle: key.ankle,
              rotation: key.rotation,
            }),
          ),
          start,
          end,
          settled: start + keys[1]!.time,
        },
        {
          ...walk,
          parent: (t: number): IAutoMovieRigidTransform =>
            AutoMovieEngineRigidTransform.prepareCompose({
              position: lowered(t),
              rotation: rotation(t),
            })(parent),
        },
      ),
      {
        type: "joint",
        start,
        end,
        bone,
        blend: "replace",
        angles: walk.angles,
      },
      ...arm(context, plan, arms, side, start, end),
    ];
  }
  const tracks: IAutoMovieMotionHumanPreparedTrack[] = [
    trunk,
    ...sided("left", "leftToes", left, leftFoot),
    ...sided("right", "rightToes", right, rightFoot),
  ];
  // The feet alternate, so a step is its foot's own in half its place.
  const events: IAutoMovieMotionEvent[] = plan.steps.flatMap(
    (step: IHumanWalkStep, i: number): IAutoMovieMotionEvent[] => {
      const count: number = Math.floor(i / 2) + 1;
      return [
        { name: `${step.side}ToeOff${count}`, time: start + step.lifts },
        { name: `${step.side}HeelStrike${count}`, time: start + step.lands },
      ];
    },
  );
  // The direct foot schedule ends at the closing foot's landing. Its planted
  // end is already the arrival, so both events refer to that same second.
  const arrival: number = start + plan.end;
  events.push(
    { name: "lastFootfall", time: arrival },
    { name: "arrive", time: arrival },
  );
  const clearance: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "clearance.armSwing" });
  // Fit default and authored carriage over the same root and legs.
  const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
    AutoMovieMotionHumanEvaluator.prepareRead(context.body, {
      ...prepareHumanPart({ tracks: orderHumanTracks(tracks, []) }),
      end,
      interrupts: {},
    });
  const carried: ReturnType<typeof walkCarriage> = walkCarriage(
    context.body,
    events,
    start + plan.end,
    (t: number): IAutoMovieMotionHumanPosture => read(t, [], undefined, context.entry.posture),
    clearance,
    start,
    (t: number): number => context.offset + t,
  );
  if (!carried.success) return withContactWarnings(carried, pitch);
  const first: IHumanWalkStep = plan.steps[0]!;
  const last: IHumanWalkStep = plan.steps.at(-1)!;
  for (const side of ["left", "right"] as const) {
    const added: number = carried.value[side];
    if (added > 0)
      tracks.push({
        ...prepareHumanJointTrack({
          start,
          end,
          bone: `${side}UpperArm`,
          blend: "add",
          angles: [
            { type: "stop", time: start, value: { x: 0, y: 0, z: 0 } },
            {
              type: "stop",
              time: start + (first.lifts + first.lands) / 2,
              value: { x: 0, y: added, z: 0 },
            },
            {
              type: "stop",
              time: start + (last.lifts + last.lands) / 2,
              value: { x: 0, y: added, z: 0 },
            },
            { type: "stop", time: start + plan.end, value: { x: 0, y: 0, z: 0 } },
          ],
        }),
        driven: false,
      });
  }
  return withContactWarnings({ ...carried, value: prepareHumanPart({
    tracks,
    events,
    defaults: clearance.use.overridden ? [clearance.use] : [],
    contacts: [
      ...plants(context, plan, "left", leftFoot.bearing, start, duration),
      ...plants(context, plan, "right", rightFoot.bearing, start, duration),
    ],
    ends: { kind: "standing" },
  }) }, pitch);
}
