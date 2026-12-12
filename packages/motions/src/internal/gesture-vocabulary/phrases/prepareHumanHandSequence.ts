import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareHumanFrame } from "../../reference-frames/prepareHumanFrame";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanDigit,
  AutoMovieHumanoidBone,
  IAutoMovieHumanDigitGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanPosture } from "../../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { prepareFitHumanDigits } from "../../body-kinematics/prepareFitHumanDigits";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { HUMAN_DIGIT_NAMES } from "../../hand-kinematics/HUMAN_DIGIT_NAMES";
import { readHumanDigitBones } from "../../hand-kinematics/readHumanDigitBones";
import { prepareFrame as humanHandPrepareFrame } from "../../hand-placement/human-hand/prepareFrame";
import { certifyHumanHandSequence } from "../../pose-clearance/certifyHumanHandSequence";
import { prepareHumanJointTrack } from "../../prepared-tracks/prepareHumanJointTrack";
import { UP } from "../../reference-frames/UP";
import { ZERO } from "../../reference-frames/ZERO";
import { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";
import type { Angles } from "./human-hand-sequence/Angles";
import type { HeldWristWindow } from "./human-hand-sequence/HeldWristWindow";
import type { IBoundContact } from "./human-hand-sequence/IBoundContact";
import type { IDigit } from "./human-hand-sequence/IDigit";
import type { IKey } from "./human-hand-sequence/IKey";
import type { ISequenceDigit } from "./human-hand-sequence/ISequenceDigit";
import type { IStagedKey } from "./human-hand-sequence/IStagedKey";
import { MIN_FACING } from "./human-hand-sequence/MIN_FACING";
import { admitKeys } from "./human-hand-sequence/admitKeys";
import { anglesOf } from "./human-hand-sequence/anglesOf";
import { contactWindow } from "./human-hand-sequence/contactWindow";
import { jointVector } from "./human-hand-sequence/jointVector";
import { keepHeldAngles } from "./human-hand-sequence/keepHeldAngles";
import { sameAngles } from "./human-hand-sequence/sameAngles";
import { sequenceRefusal } from "./human-hand-sequence/sequenceRefusal";
import { writeAngles } from "./human-hand-sequence/writeAngles";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Fit digit goals at their own key postures (Handrix §5.2.1) and publish joint curves. */
export function prepareHumanHandSequence<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.ISequence<Instant>,
  riding?: HeldWristWindow,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { body, entry } = context;
  const { phases, side } = props;
  const start: number = props.start === undefined
    ? 0
    : phases.time(props.start);
  const back: number | undefined =
    props.back === undefined ? undefined : phases.time(props.back);
  if (props.keys.length === 0)
    return sequenceRefusal("keys", 0, "a sequence needs at least one key", "add a key", context.offset + start);
  if (props.prop !== undefined && entry.holds[side] !== props.prop)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: props.prop,
      reason: `the ${side} hand does not enter holding ${props.prop}`,
      fix: "take the prop first or use the hand holding it",
    }, context.offset);

  const digits: IDigit[] = HUMAN_DIGIT_NAMES.map((name): IDigit => ({
    name: name.toLowerCase() as IDigit["name"],
    goal: `${side}${name}`,
    bones: readHumanDigitBones(side, name),
  })).filter((digit: IDigit): boolean =>
    digit.bones.every((bone: AutoMovieHumanoidBone): boolean =>
      body.topology.reachableBones.includes(bone),
    ),
  );
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(
    context,
  );
  const admitted: ReturnType<typeof admitKeys> = admitKeys(
    context,
    props,
    digits,
    start,
    back,
  );
  if (!admitted.success) return admitted;
  const keys: readonly IKey[] = admitted.value;
  const events: IAutoMovieMotionEvent[] = keys.flatMap(
    (key: IKey): IAutoMovieMotionEvent[] =>
      key.event === undefined ? [] : [{ name: key.event, time: key.time }],
  );
  if (keys.every((key: IKey): boolean => key.digits.length === 0))
    return { success: true, value: prepareHumanPart({ events }) };
  const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
    AutoMovieMotionHumanPosture.prepareDisplay(body, entry.pose);
  const fit: ReturnType<typeof prepareFitHumanDigits> | undefined = keys.some(
    (key: IKey): boolean =>
      key.digits.some(
        (digit: ISequenceDigit): boolean => digit.authored.type === "contact",
      ),
  )
    ? prepareFitHumanDigits(body)
    : undefined;
  const bonesOf: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
  const touch: IAutoMovieMotionHumanDefault.IValued =
    AutoMovieMotionHumanDefaults.value(context, { key: "contact.touch" });
  const tolerance: number = touch.value as number;
  const entered: Angles = anglesOf(entry.pose.joints);
  const staged: IStagedKey[] = [{ time: start, stop: true, angles: entered }];
  const contacts: IAutoMovieMotionHumanPreparedContact[] = [];
  const warnings: IAutoMovieMotionError[] = [...(admitted.warnings ?? [])];
  let holding: IBoundContact[] = [];
  for (const [index, key] of keys.entries()) {
    const previous: Angles = staged.at(-1)!.angles;
    const angles: Angles = previous.slice();
    const goals: Partial<Record<AutoMovieHumanDigit, IAutoMovieHumanDigitGoal>> = {};
    const bound: IBoundContact[] = [];
    const observed: ReturnType<typeof beneath> | undefined =
      key.digits.some((one: ISequenceDigit): boolean => one.authored.type === "contact")
        ? beneath(key.time) : undefined;
    if (observed?.success === false) return withContactWarnings(observed, { warnings });
    warnings.push(...(observed?.warnings ?? []));
    const posture: IAutoMovieMotionHumanPosture | undefined = observed?.value;
    for (const { digit, authored, axis } of key.digits) {
      if (authored.type === "pose") {
        for (const [i, bone] of digit.bones.entries()) {
          const value: IAutoMovieVector3 = {
            x: authored.flexion[i]!,
            y: i === 0 ? (authored.spread ?? 0) : 0,
            z: 0,
          };
          const limited: IAutoMovieVector3 = jointVector(
            body.projection.values(bone, value.x, value.y, value.z),
          );
          if (!sameAngles(value, limited))
            return withContactWarnings(sequenceRefusal(axis, value, `${bone} exceeds its joint range`, "give angles in the digit's clinical range", context.offset + key.time), { warnings });
          angles[AutoMovieEngineBoneIndex[bone]] = value;
        }
        continue;
      }
      const placed: ReturnType<ReturnType<ReturnType<typeof prepareHumanFrame>>["at"]> =
        prepareHumanFrame(context, authored.target)((): IAutoMovieMotionHumanPosture => posture!).at(key.time);
      if (!placed.success) return withContactWarnings(placed, { warnings });
      warnings.push(...(placed.warnings ?? []));
      const frame: IAutoMovieRigidTransform = placed.value;
      const outward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(frame.rotation, UP);
      goals[digit.goal] = {
        point: frame.position,
        normal: outward,
        surface: authored.digit.endsWith("Tip") ? "tip" : "pad",
        contact: true,
      };
      // A new fit starts from this key's own entry, not a previous fit.
      for (const bone of digit.bones) {
        const slot: number = AutoMovieEngineBoneIndex[bone];
        angles[slot] = entered[slot];
      }
      bound.push({ axis, digit, authored, frame, outward });
    }
    if (bound.length > 0) {
      context.work?.({
        kind: "fit",
        operation: "fitHumanDigits",
        command: "AutoMovieMotionHumanHand.sequence",
      });
      const pose: IAutoMoviePose = display(posture!);
      const fitted: IAutoMoviePose = fit!(
        writeAngles(pose, digits, angles),
        goals,
      );
      const result: Angles = anglesOf(fitted.joints);
      const bones: ReturnType<ReturnType<typeof preparePoseBones>> = bonesOf(
        fitted,
      );
      for (const contact of bound) {
        const actual: IAutoMovieMotionHumanHand.IFrame = humanHandPrepareFrame(
          body, side, contact.authored.digit,
        )(bones);
        const miss: number = AutoMovieEngineVector3.distance(
          actual.point,
          contact.frame.position,
        );
        const facing: number = -AutoMovieEngineVector3.dot(
          actual.normal,
          contact.outward,
        );
        if (miss > tolerance || facing < MIN_FACING)
          return withContactWarnings(refuseHumanMotion({
            kind: "reach",
            axis: contact.axis,
            value: miss,
            feasible: { kind: "range", minimum: 0, maximum: tolerance, unit: "m" },
            reason: `the digit misses its contact point by ${miss} m or cannot oppose its normal at ${key.time} s`,
            fix: "bring the contact inside the digit's reach and face it toward the digit",
          }, context.offset + key.time, contact.frame.position), { warnings });
        for (const bone of contact.digit.bones) {
          const slot: number = AutoMovieEngineBoneIndex[bone];
          angles[slot] = result[slot];
        }
      }
    }
    const continuity: ReturnType<typeof keepHeldAngles> = keepHeldAngles(holding, previous, angles, context.offset + key.time);
    if (!continuity.success) return withContactWarnings(continuity, { warnings });
    warnings.push(...(continuity.warnings ?? []));
    if (key.time === start) staged.pop();
    staged.push({ time: key.time, stop: key.stop, angles });
    holding = bound.filter((contact: IBoundContact): boolean => contact.authored.hold !== false);
    for (const contact of holding) {
      const end: number = keys[index + 1]?.time ?? back ?? phases.end;
      if (end <= key.time) continue;
      const window: ReturnType<typeof contactWindow> = contactWindow(context, side, contact, key.time, end, phases.end, posture!, riding);
      if (!window.success) return withContactWarnings(window, { warnings });
      warnings.push(...(window.warnings ?? []));
      contacts.push(window.value);
    }
  }
  if (back !== undefined) {
    const continuity: ReturnType<typeof keepHeldAngles> = keepHeldAngles(holding, staged.at(-1)!.angles, entered, context.offset + back);
    if (!continuity.success) return withContactWarnings(continuity, { warnings });
    warnings.push(...(continuity.warnings ?? []));
    staged.push({ time: back, stop: true, angles: entered });
  }

  const tracks: IAutoMovieMotionHumanPreparedJoint[] = digits.flatMap(
    (digit: IDigit): IAutoMovieMotionHumanPreparedJoint[] =>
      digit.bones.map(
        (bone: AutoMovieHumanoidBone): IAutoMovieMotionHumanPreparedJoint => {
          const slot: number = AutoMovieEngineBoneIndex[bone];
          return prepareHumanJointTrack({
            bone,
            start,
            end: phases.end,
            blend: "replace",
            angles: staged.map(
              (key: IStagedKey): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
                type: key.stop ? "stop" : "pass",
                time: key.time,
                value: key.angles[slot] ?? ZERO,
              }),
            ),
          });
        },
      ),
  );
  if (tracks.length !== 0) {
    const clearance: ReturnType<typeof certifyHumanHandSequence> = certifyHumanHandSequence(
      context,
      digits.map((digit: IDigit): readonly AutoMovieHumanoidBone[] => digit.bones),
      tracks,
      staged.map((key: IStagedKey): IAutoMoviePose => writeAngles(entry.pose, digits, key.angles)),
      start,
      staged.at(-1)!.time,
      tolerance,
    );
    if (!clearance.success) return withContactWarnings(clearance, { warnings });
    warnings.push(...(clearance.warnings ?? []));
  }
  return withContactWarnings({ success: true, value: prepareHumanPart({ tracks, events, contacts, defaults: [touch.use] }) }, { warnings });
}
