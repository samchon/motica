import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { crossAnkleEntry } from "../seated-ankle-cross/crossAnkleEntry";
import { fitSeatedAnkleCross } from "../seated-ankle-cross/fitSeatedAnkleCross";
import { prepareSeatedAnkleCrossInterpolation } from "../seated-ankle-cross/prepareSeatedAnkleCrossInterpolation";
import { readSeatedAnkleCrossChair } from "../seated-ankle-cross/readSeatedAnkleCrossChair";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Fit and certify an ankle's approach to the opposite thigh and its return. */
export function prepareHumanReachAnkleCross<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.ILegAnkleCross<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { phases, side, target } = props;
  const start: number = props.start === undefined
    ? 0
    : phases.time(props.start);
  const contact: number = phases.time(props.contact);
  const release: number = phases.time(props.release);
  const back: number = phases.time(props.back);
  if (start < 0 || contact <= start || release < contact || back <= release || phases.end < back)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "times",
      value: { start, contact, release, back },
      reason: "crossing and uncrossing need time on the authored clock",
      fix: "put contact after start and return after release",
    });
  const other: "left" | "right" = side === "left" ? "right" : "left";
  const upper: AutoMovieHumanoidBone = `${other}UpperLeg`;
  if (target.link !== upper || (target.entity !== undefined && target.entity !== context.subject))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "target.link",
      value: target,
      reason: "the crossed ankle bears on the performer's other thigh",
      fix: `name ${upper} on the performer as the segment`,
    });
  const ratio = admitHumanNumericRange("target.share", target.share, { kind: "range", minimum: 0, maximum: 1, unit: "" });
  if (!ratio.success) return ratio;
  const ground = crossAnkleEntry(context, side);
  if (!ground.success) return ground;
  const lifted: "leftFoot" | "rightFoot" = `${side}Foot`;
  const plant: IAutoMovieMotionHumanEntryState.ISupport = ground.value.find(
    ({ part }): boolean => part === lifted,
  )!;
  const chair = readSeatedAnkleCrossChair(context, back);
  if (!chair.success) return { ...chair, value: null };
  const placed: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> =
    prepareHumanFrame(context, target)().atResult(contact);
  if (!placed.success) return withContactWarnings(placed, ground, chair);
  const station: IAutoMovieRigidTransform = placed.value;
  if (
    target.face !== undefined &&
    AutoMovieEngineQuaternion.rotateVector(station.rotation, { x: 0, y: 1, z: 0 }).y <= 0
  )
    return withContactWarnings(refuseHumanMotion({
      kind: "affordance",
      axis: "target.face",
      value: target.face,
      reason: "the bearing surface needs an upward-facing normal",
      fix: "name the exposed face of the other thigh or omit the face",
    }, context.offset + contact, station.position), ground, chair, placed);
  const outward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
      context.entry.posture.yaw,
    ),
    { x: side === "left" ? 1 : -1, y: 0, z: 0 },
  );
  let failure = "";
  const path = fitSeatedAnkleCross(
    context.body,
    context.entry,
    side,
    outward,
    {
      station: station.position,
      floor: plant.support.kind === "ground" ? plant.support : { kind: "ground" },
      ...(chair.value === null ? {} : { chair: chair.value }),
      report: (detail) => { failure = detail; },
    },
  );
  if (path === undefined)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "target",
      value: target,
      reason: `the raised leg has no fitted path to that thigh segment at ${contact} s (${failure})`,
      fix: "choose another station along the other thigh or a different seated stance",
    }, context.offset + contact, station.position), ground, chair, placed);

  const channel: "leftLeg" | "rightLeg" = `${side}Leg`;
  const duration: number = phases.end;
  const contacts: IAutoMovieMotionHumanContactWindow[] = [
    {
      part: lifted,
      kind: "bear",
      load: 0,
      start: contact / duration,
      end: release / duration,
      support: {
        kind: "person",
        type: "bone",
        subject: context.subject,
        bone: upper,
      },
    },
  ];
  if (start === 0) contacts.unshift({ ...plant, start: 0, end: 0 });
  if (back === duration) contacts.push({ ...plant, start: 1, end: 1 });

  const posture: IAutoMovieMotionHumanPosture = context.entry.posture;
  const limbs: IAutoMovieMotionHumanPosture["limbs"] = { ...posture.limbs };
  delete limbs[channel];
  const joints: IAutoMovieMotionHumanPosture["joints"] = { ...posture.joints };
  for (const joint of context.entry.pose.joints)
    if (joint.bone === lifted || joint.bone === `${side}Toes`)
      joints[joint.bone] = [joint.flexion ?? 0, joint.abduction ?? 0, joint.twist ?? 0];
  const segments = path.slice(0, -1).map(
    (from, i): ReturnType<typeof prepareSeatedAnkleCrossInterpolation> =>
      prepareSeatedAnkleCrossInterpolation(from, path[i + 1]!),
  );
  const { share } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const value = prepareHumanPart({
    tracks: [
      {
        type: "posture",
        name: `reach.ankleCross.${side}.${start}`,
        slot: 0,
        start,
        end: back,
        over: true,
        channels: [channel],
        driven: [channel],
        read(time: number): IAutoMovieMotionHumanPosture {
          const ratio: number = time < contact
            ? Math.max(0, (time - start) / (contact - start))
            : time <= release
              ? 1
              : Math.max(0, (back - time) / (back - release));
          if (ratio === 0) return posture;
          const key: number = ratio * segments.length;
          const index: number = Math.min(segments.length - 1, Math.floor(key));
          const { hip, knee } = segments[index]!(share(key - index));
          return {
            ...posture,
            limbs,
            joints: {
              ...joints,
              [hip.bone]: [hip.flexion ?? 0, hip.abduction ?? 0, hip.twist ?? 0],
              [knee.bone]: [
                knee.flexion ?? 0,
                knee.abduction ?? 0,
                knee.twist ?? 0,
              ],
            },
          };
        },
      },
    ],
    events: [
      { name: "ankleContact", time: contact },
      { name: "ankleRelease", time: release },
      { name: "footDown", time: back },
    ],
    contacts,
    ends: context.entry.base,
  });
  return withContactWarnings({ success: true, value }, ground, chair, placed);
}
