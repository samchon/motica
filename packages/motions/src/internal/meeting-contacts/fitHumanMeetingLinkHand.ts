import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareLayPreparedLimb } from "../prepared-track-sampling/prepareLayPreparedLimb";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { HUMAN_MEETING_LINK_COMMAND } from "./HUMAN_MEETING_LINK_COMMAND";
import type { IHumanMeetingLinkHand } from "./IHumanMeetingLinkHand";
import type { IHumanMeetingLinkKey } from "./IHumanMeetingLinkKey";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Fit and verify the wrist at the boundaries and authored interior keys. */
export function fitHumanMeetingLinkHand(
  context: IAutoMovieMotionHumanActionContext,
  hand: IHumanMeetingLinkHand,
  keys: readonly IHumanMeetingLinkKey[],
  site: number,
  assemble: ReturnType<typeof prepareAssembleHumanPosture>,
  reach: number,
  touch: number,
  end: number,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedLimb, IAutoMovieMotionError, null> {
  const { side }: IHumanMeetingLinkHand["effector"] = hand.effector;
  const upper: number = AutoMovieEngineBoneIndex[`${side}UpperArm`];
  const lower: number = AutoMovieEngineBoneIndex[`${side}LowerArm`];
  const wrist: number = AutoMovieEngineBoneIndex[hand.bone];
  const first: IHumanMeetingLinkKey = keys[0]!;
  const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    AutoMovieEngineQuaternion.inverse(first.frames[site]!.rotation),
    first.bones[wrist]!.worldRotation,
  );
  const point: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineQuaternion.rotateVector(rotation, hand.local),
    -1,
  );
  const fitted: IHumanLimbKey[] = [];
  for (const [index, { time, pose, frames, bones }] of keys.entries()) {
      const frame: IAutoMovieRigidTransform = frames[site]!;
      const place: (point: IAutoMovieVector3) => IAutoMovieVector3 =
        AutoMovieEngineRigidTransform.preparePoint(frame);
      const target: IAutoMovieVector3 = place(point);
      const distance: number = AutoMovieEngineVector3.distance(bones[upper]!.worldPosition, target);
      if (distance > reach)
        return refuseHumanMotion({
          kind: "reach",
          axis: hand.axis,
          value: distance,
          feasible: { kind: "range", minimum: 0, maximum: reach, unit: "m" },
          reason: `the ${side} wrist exceeds its reach margin at ${time} s`,
          fix: "bring the partner's region nearer the holding arm",
        }, context.offset + time, target);
      fitted.push({
        type: index === 0 || index === keys.length - 1 ? "stop" : "pass",
        time,
        pose,
        frame,
        goal: {
          point,
          rotation,
          bend: AutoMovieEngineRigidTransform.prepareLocalPoint(frame)(
            bones[lower]!.worldPosition,
          ),
          reach: "exact",
        },
      });
  }
  const prepared: IAutoMovieResult<IAutoMovieMotionHumanPreparedLimb, IAutoMovieMotionError, null> =
    prepareHumanLimbTrackResult({
      start: first.time,
      end,
      body: context.body,
      limb: `${side}Arm`,
      input: hand.input,
      keys: fitted,
      command: HUMAN_MEETING_LINK_COMMAND,
      ...(context.work === undefined ? {} : { work: context.work }),
    });
  if (!prepared.success) return {
    ...prepared,
    errors: prepared.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError =>
      error.kind === "reach" ? { ...error, axis: hand.axis, source: error } : error),
  };
  const track: IAutoMovieMotionHumanPreparedLimb = prepared.value;
  const lay: ReturnType<typeof prepareLayPreparedLimb> =
    prepareLayPreparedLimb(context.body, { ...track, source: 0 });
  const readHand: ReturnType<typeof preparePoseBones> =
    preparePoseBones(context.body, [hand.bone]);
  const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  for (const { time, frames, posture } of keys) {
    const frame: IAutoMovieRigidTransform = frames[site]!;
    const input: IAutoMovieMotionFrameSample = {
      transform: frame,
      velocity: zero,
      angularVelocity: zero,
      acceleration: zero,
    };
    const bones: IAutoMovieResolvedBones =
      readHand(assemble(lay(time, [input], posture)).pose);
    const point: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
      AutoMovieEngineRigidTransform.bone(bones[wrist]!),
    )(hand.local);
    const gap: number = AutoMovieEngineVector3.distance(point, frame.position);
    if (gap > touch)
      return withContactWarnings(refuseHumanMotion({
        kind: "reach",
        axis: hand.axis,
        value: gap,
        feasible: { kind: "range", minimum: 0, maximum: touch, unit: "m" },
        reason: `the displayed ${side} hand misses the partner's region at ${time} s`,
        fix: "move the receiving region or turn the holding hand at entry",
      }, context.offset + time, point), prepared);
  }
  return prepared;
}
