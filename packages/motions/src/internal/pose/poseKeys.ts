import { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPose,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedRoot,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { HUMAN_CHANNEL_ORDER } from "../action-channels/HUMAN_CHANNEL_ORDER";
import { motionHumanChannel } from "../action-channels/motionHumanChannel";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeadingAngles } from "../body-kinematics/humanPostureHeadingAngles";
import { prepareHumanFloorRest } from "../body-kinematics/prepareHumanFloorRest";
import { turnHumanPosture } from "../body-kinematics/turnHumanPosture";
import type { IPrepareHumanFloorRestRest } from "../floor-support/IPrepareHumanFloorRestRest";
import { prepareHumanPoseSupportCurve } from "../posture-curves/prepareHumanPoseSupportCurve";
import { prepareReadPreparedRotation } from "../prepared-track-sampling/prepareReadPreparedRotation";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import type { IHumanGoalKey } from "../prepared-tracks/IHumanGoalKey";
import { prepareHumanGoalTracks } from "../prepared-tracks/prepareHumanGoalTracks";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import { prepareHumanRootTrack } from "../prepared-tracks/prepareHumanRootTrack";
import { ZERO_TUPLE } from "../reference-frames/ZERO_TUPLE";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import type { IViaPoints } from "./IViaPoints";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { QUARTER_TURN } from "./QUARTER_TURN";
import { admitRanges } from "./admitRanges";
import { prepareViaPoints } from "./prepareViaPoints";
import { preparePoseKeyTimes } from "./timed";
import { unwrapped } from "./unwrapped";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Fit whole-body key postures and return the first inadmissible key or interval. */
export function poseKeysResult<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanPose.IKeys<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const clock: ReturnType<typeof preparePoseKeyTimes<Instant>> = preparePoseKeyTimes(props.phases, props.keys);
  if (!clock.success) return humanValidationFailure(context, clock.errors);
  const times: readonly number[] = clock.value;
  const first: IAutoMovieMotionHumanPosture = props.keys[0]!.posture;
  const lain: boolean = props.keys[0]!.lying !== undefined;
  for (const [i, key] of props.keys.entries()) {
      if ((key.lying !== undefined) !== lain)
        return humanValidationFailure(context, [{
          kind: "parameter",
          axis: `keys[${i}].lying`,
          value: key.lying,
          reason: lain
            ? "the first key states a lying attitude and this one does not"
            : "this key states a lying attitude and the first does not",
          fix: "give a lying attitude in every key or in none",
        }], times[i]);
      for (const field of ["limbs", "rotation", "digits"] as const)
        if (
          JSON.stringify(key.posture[field] ?? null) !==
          JSON.stringify(first[field] ?? null)
        )
          return humanValidationFailure(context, [{
            kind: "parameter",
            axis: `keys[${i}].posture.${field}`,
            value: key.posture[field],
            reason: `the key's ${field} differ from the first key's; a key posture moves its root, heading, tips and joints only`,
            fix: "hold the same limb goals in every key, and move a limb with Reach or Foot",
          }], times[i]);
  }
  // Every key as one coordinate vector: the root's position, the heading
  // and tips (or a lying heading, turn and a spare zero), then each joint
  // any key names (zero where a key leaves it out), in the keys' own order,
  // so the spline is a closed form of them. A lying turn is not wrapped,
  // since a roll keeps adding turns.
  const bones: AutoMovieHumanoidBone[] = [];
  for (const key of props.keys)
    for (const bone of Object.keys(key.posture.joints) as AutoMovieHumanoidBone[])
      if (!bones.includes(bone)) bones.push(bone);
  const coordinates: number[][] = unwrapped(
    props.keys.map(
      (key: IAutoMovieMotionHumanPose.IKey<Instant>): number[] => [
        key.posture.root.x,
        key.posture.root.y,
        key.posture.root.z,
        ...(key.lying === undefined
          ? [key.posture.yaw, key.posture.pitch, key.posture.roll]
          : [key.lying.yaw, key.lying.turn, 0]),
        ...bones.flatMap((bone: AutoMovieHumanoidBone): number[] => [
          ...(key.posture.joints[bone] ?? ZERO_TUPLE),
        ]),
      ],
    ),
    lain ? [3] : [3, 4, 5],
  );
  // The attitude a coordinate vector holds.
  function attitude(
    x: readonly number[],
  ): Pick<IAutoMovieMotionHumanPosture, "yaw" | "pitch" | "roll"> {
    return lain
      ? AutoMovieMotionHumanPose.lying({ yaw: x[3]!, turn: x[4]! })
      : { yaw: x[3]!, pitch: x[4]!, roll: x[5]! };
  }
  // The joints a coordinate vector holds.
  function joints(x: readonly number[]): IAutoMovieMotionHumanPosture["joints"] {
    const held: IAutoMovieMotionHumanPosture["joints"] = {};
    bones.forEach((bone: AutoMovieHumanoidBone, i: number): void => {
      held[bone] = [x[6 + 3 * i]!, x[7 + 3 * i]!, x[8 + 3 * i]!];
    });
    return held;
  }
  const last: number = times.length - 1;
  // The range bound and each prepared track use the same stops.
  const types: readonly ("stop" | "pass")[] = props.keys.map(
    (key: IAutoMovieMotionHumanPose.IKey<Instant>, k: number): "stop" | "pass" =>
      k === 0 || k === last || key.stop === true ? "stop" : "pass",
  );
  const fitted: ReturnType<typeof prepareViaPoints> = prepareViaPoints(times, coordinates, types, context);
  if (!fitted.success) return fitted;
  const spline: IViaPoints = fitted.value;
  const ranged: ReturnType<typeof admitRanges> = admitRanges(context.body, times, spline, bones, props.keys, context.offset);
  if (!ranged.success) return withContactWarnings(ranged, fitted);
  const channels: readonly AutoMovieMotionHumanChannel[] =
    props.channels ?? HUMAN_CHANNEL_ORDER;
  function keyed(x: readonly number[]): IAutoMovieMotionHumanPosture {
    return {
      ...first,
      root: { x: x[0]!, y: x[1]!, z: x[2]! },
      ...attitude(x),
      joints: joints(x),
    };
  }
  let postures: readonly IHumanGoalKey[] = coordinates.map(
    (x: readonly number[], k: number): IHumanGoalKey => ({
      type: types[k]!,
      time: times[k]!,
      posture: keyed(x),
    }),
  );
  // The rotation at each key, and at even seconds between two keys whose
  // heading, tips or turn move more than a quarter turn, so no rotation
  // segment turns half a turn, where the short way is undefined.
  const rotations: readonly AutoMovieEngineMotionKeyCurve.IRotationKey[] =
    coordinates.flatMap(
      (
        x: readonly number[],
        k: number,
      ): AutoMovieEngineMotionKeyCurve.IRotationKey[] => {
        const next: readonly number[] = coordinates[k + 1] ?? x;
        const start: number = times[k]!;
        const duration: number = (times[k + 1] ?? start) - start;
        const pieces: number = Math.max(
          1,
          Math.ceil(
            Math.max(
              ...[3, 4, 5].map((c: number): number =>
                Math.abs(next[c]! - x[c]!),
              ),
            ) / QUARTER_TURN,
          ),
        );
        return Array.from(
          { length: pieces },
          (
            _unused: unknown,
            j: number,
          ): AutoMovieEngineMotionKeyCurve.IRotationKey => {
            const time: number = start + (duration * j) / pieces;
            return {
              type: j === 0 ? types[k]! : "pass",
              time,
              value: turnHumanPosture({
                ...postures[k]!.posture,
                ...attitude(j === 0 ? x : spline.at(time)),
                limbs: {},
              }).rotation,
            };
          },
        );
      },
    );
  const start: number = times[0]!;
  const end: number = times[last]!;
  const roots: IAutoMovieMotionHumanPreparedRoot[] = [];
  const warnings: IAutoMovieMotionError[] = [...(fitted.warnings ?? []), ...(ranged.warnings ?? [])];
  if (channels.includes("root")) {
    const root: IAutoMovieMotionHumanPreparedRoot = prepareHumanRootTrack({
      start,
      end,
      position: postures.map(
        (key: IHumanGoalKey): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
          type: key.type,
          time: key.time,
          value: turnHumanPosture({ ...key.posture, limbs: {} }).position,
        }),
      ),
      rotation: rotations,
    });
    if (props.support !== undefined || props.pivot !== undefined) {
      const keyedBones: readonly AutoMovieHumanoidBone[] = bones.filter(
        (bone: AutoMovieHumanoidBone): boolean =>
          channels.includes(motionHumanChannel(bone)),
      );
      const rest: ReturnType<typeof prepareHumanFloorRest> =
        prepareHumanFloorRest(context.body, props.pivot);
      const support: ReturnType<ReturnType<typeof prepareHumanFrame>>["at"] | undefined =
        props.support === undefined
          ? undefined
          : prepareHumanFrame(context, props.support)().at;
      const rotation: (t: number) => IAutoMovieQuaternion =
        prepareReadPreparedRotation(root.rotation);
      const position: (t: number) => IAutoMovieVector3 =
        prepareReadPreparedVector(root.position);
      function displayed(t: number): IAutoMovieMotionHumanPosture {
        const posture: IAutoMovieMotionHumanPosture = keyed(spline.at(t));
        const joints: IAutoMovieMotionHumanPosture["joints"] = {
          ...context.entry.posture.joints,
        };
        for (const bone of keyedBones) joints[bone] = posture.joints[bone]!;
        return {
          ...posture,
          ...humanPostureHeadingAngles(rotation(t)),
          root: position(t),
          rotation: undefined,
          limbs: turnHumanPosture(posture).limbs,
          joints,
        };
      }
      const curve: ReturnType<typeof prepareHumanPoseSupportCurve> = prepareHumanPoseSupportCurve(
        times.filter((_time: number, i: number): boolean => types[i] === "stop"),
        root.rotation.times,
        (t: number): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> => {
          const frame: ReturnType<NonNullable<typeof support>> | undefined = support?.(t);
          if (frame?.success === false) return frame;
          const posture: IAutoMovieMotionHumanPosture = displayed(t);
          const rested: IPrepareHumanFloorRestRest = rest(posture);
          return {
            success: true,
            value: {
              x: posture.root.x - (rested.pivot?.x ?? 0),
              y: frame === undefined ? posture.root.y : rested.floor + frame.value.position.y,
              z: posture.root.z - (rested.pivot?.z ?? 0),
            },
            ...(frame?.warnings === undefined ? {} : { warnings: frame.warnings }),
          };
        },
      );
      if (!curve.success) return withContactWarnings(curve, { warnings });
      warnings.push(...(curve.warnings ?? []));
      root.position = curve.value;
      const restedPosition: (t: number) => IAutoMovieVector3 =
        prepareReadPreparedVector(root.position);
      postures = postures.map((key: IHumanGoalKey): IHumanGoalKey => ({
        ...key,
        posture: { ...displayed(key.time), root: restedPosition(key.time) },
      }));
    }
    roots.push(root);
  }
  const goals: readonly IAutoMovieMotionHumanPreparedTrack[] =
    prepareHumanGoalTracks(context, postures, times[0]!, times[last]!);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [
      ...roots,
      ...bones
        .map((bone: AutoMovieHumanoidBone, i: number): IAutoMovieMotionHumanPreparedJoint =>
          prepareHumanJointTrack({
            start: times[0]!,
            end: times[last]!,
            bone,
            blend: "replace",
            angles: coordinates.map(
              (
                x: readonly number[],
                k: number,
              ): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
                type: types[k]!,
                time: times[k]!,
                value: { x: x[6 + 3 * i]!, y: x[7 + 3 * i]!, z: x[8 + 3 * i]! },
              }),
            ),
          }),
        )
        .filter((track: IAutoMovieMotionHumanPreparedJoint): boolean =>
          channels.includes(motionHumanChannel(track.bone)),
        ),
      ...goals.filter((track: IAutoMovieMotionHumanPreparedTrack): boolean =>
        track.type === "limb"
          ? channels.includes(track.limb)
          : track.type === "joint" &&
            channels.includes(motionHumanChannel(track.bone)),
      ),
    ],
  });
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
