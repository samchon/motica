import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineHingedArmSwivel,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanReach,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import {
  prepareAssembleHumanPosture,
} from "../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { frameBones as humanHandFrameBones } from "../hand-placement/human-hand/frameBones";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { preparePoint as humanHandPreparePoint } from "../hand-placement/human-hand/preparePoint";
import {
  preparePlaceHumanHandSurface,
} from "../hand-placement/preparePlaceHumanHandSurface";
import { prepareLayPreparedLimb } from "../prepared-track-sampling/prepareLayPreparedLimb";
import { SIDES as HUMAN_HAND_SIDES } from "../reference-frames/SIDES";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { groupHumanKeyIndices } from "./groupHumanKeyIndices";
import type { IHumanLimbKey } from "./IHumanLimbKey";
import { keyHumanLimbPoint } from "./keyHumanLimbPoint";
import { CONTACT_TURNS } from "./prepare-human-reach-meet/CONTACT_TURNS";
import type { IMeetKey } from "./prepare-human-reach-meet/IMeetKey";
import type { IMeetPose } from "./prepare-human-reach-meet/IMeetPose";
import { leftRegion } from "./prepare-human-reach-meet/leftRegion";
import { meetRotation } from "./prepare-human-reach-meet/meetRotation";
import { meetSurface } from "./prepare-human-reach-meet/meetSurface";
import { prepareFitHumanLimbKey } from "./prepareFitHumanLimbKey";
import { prepareHumanCurve } from "./prepareHumanCurve";
import { prepareHumanJointTrack } from "./prepareHumanJointTrack";
import { radiansHumanCurve } from "./radiansHumanCurve";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IFittedHumanLimbKey } from "./prepare-fit-human-limb-key/IFittedHumanLimbKey";

/**
 * Place the contact surfaces on one frame and prepare two keyed reaches.
 *
 * The palm attitude and flat shape follow `everyday/internal/gestureStrokeUpright.ts`.
 * The hand-local offsets follow `gestureHands.ts` and `handGoals.ts`. The clasp
 * uses the palm-on-dorsum convention from `prepareHumanFrame.ts`.
 */
export function prepareHumanReachMeet<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IMeet<Instant>,
  maximum: number,
  margin: IAutoMovieMotionHumanDefault.IUse,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { body, subject }: typeof context = context;
  const { phases, times, contact }: typeof props = props;
  const ready: number = phases.time(times.contact);
  const release: number =
    times.release === undefined ? phases.end : phases.time(times.release);
  if (times.release !== undefined && release <= ready)
    return refuseHumanMotion({
      performer: subject,
      kind: "parameter",
      axis: "times",
      value: { contact: ready, release },
      reason: "the hands must meet before they part",
      fix: "give a release instant after contact",
    }, context.offset + ready);
  for (const side of HUMAN_HAND_SIDES) {
    const held: string | undefined = context.entry.holds[side];
    if (held !== undefined)
      return refuseHumanMotion({
        performer: subject,
        kind: "affordance",
        axis: "contact",
        value: held,
        reason: `${subject}'s ${side} hand holds ${held}`,
        fix: "free both hands before bringing them together",
      }, context.offset);
  }
  const retract: boolean = release < phases.end;
  const trackEnd: number = retract ? phases.end : Infinity;
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const readBones: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    [
      "head",
      "leftUpperArm",
      "rightUpperArm",
      "leftLowerArm",
      "rightLowerArm",
      "leftHand",
      "rightHand",
    ],
  );
  const weights: AutoMovieEngineMotionKeyCurve.IKey[] = [
    ...(ready === 0 ? [] : [{ type: "stop" as const, time: 0, value: 0 }]),
    { type: "stop", time: ready, value: 1 },
    ...(release === ready
      ? []
      : [{ type: "stop" as const, time: release, value: 1 }]),
    ...(retract
      ? [{ type: "stop" as const, time: phases.end, value: 0 }]
      : []),
  ];
  const weight: IAutoMovieMotionHumanPreparedCurve = prepareHumanCurve({
    type: "scalar",
    keys: weights,
  });
  const postures: IAutoMovieMotionHumanPosture[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const { time } of weights) {
    const observed: ReturnType<typeof beneath> = beneath(time);
    if (!observed.success) return withContactWarnings(observed, { warnings });
    warnings.push(...(observed.warnings ?? []));
    postures.push(observed.value);
  }
  // Equal lower postures share bones. Their resting wrists are independent of
  // the contact roll, while a meeting wrist is shared only within one roll.
  const keys: IMeetKey[] = [];
  const rests: number[][] = [];
  const meetings: number[][] = [];
  for (const [posture, indices] of groupHumanKeyIndices(postures)) {
    const pose: IAutoMoviePose = assemble(posture).pose;
    const base: IMeetPose = { posture, pose, bones: readBones(pose) };
    const rest: number[] = [];
    const meeting: number[] = [];
    for (const index of indices) {
      const { time, value }: AutoMovieEngineMotionKeyCurve.IKey = weights[index]!;
      keys[index] = { ...base, time, resting: value === 0 };
      (value === 0 ? rest : meeting).push(index);
    }
    if (rest.length) rests.push(rest);
    if (meeting.length) meetings.push(meeting);
  }
  const arrival: IMeetKey = keys[ready === 0 ? 0 : 1]!;
  const placed: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> = prepareHumanFrame(context, props.site)(
      (): IAutoMovieMotionHumanPosture => arrival.posture,
    ).at(ready);
  if (!placed.success) return withContactWarnings(placed, { warnings });
  const site: IAutoMovieRigidTransform = placed.value;
  const touch: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "contact.touch" });
  const shape: IAutoMovieMotionHumanHand.Shape =
    contact === "fingertips" ? "point" : "flat";
  const tracks: IAutoMovieMotionHumanPreparedTrack[] = [];
  warnings.push(...(placed.warnings ?? []));
  for (const side of HUMAN_HAND_SIDES) {
    const fingers: ReturnType<typeof HumanHandShape> = HumanHandShape(
      side,
      shape,
    );
    const arm: ReturnType<typeof prepareArm> = prepareArm(side, fingers);
    warnings.push(...(arm.warnings ?? []));
    if (!arm.success) return { ...arm, ...(warnings.length === 0 ? {} : { warnings }) };
    tracks.push(arm.value);
    for (const [bone, angles] of Object.entries(fingers))
      tracks.push({
        ...prepareHumanJointTrack({
          start: 0,
          end: trackEnd,
          bone: bone as AutoMovieHumanoidBone,
          blend: "replace",
          angles: [
            {
              type: "stop",
              time: ready,
              value: { x: angles![0], y: angles![1], z: angles![2] },
            },
          ],
        }),
        weight,
      });
  }

  return { success: true, ...(warnings.length === 0 ? {} : { warnings }), value: prepareHumanPart({
    tracks,
    events: [
      { name: "contact", time: ready },
      ...(times.release === undefined
        ? []
        : [{ name: "release", time: release }]),
    ],
    contacts: [
      {
        part: "rightHand",
        kind: "bear",
        load: 0,
        start: ready / phases.end,
        end: release / phases.end,
        region: contact === "fingertips" ? "indexTipRight" : "palmRight",
        support: {
          kind: "person",
          type: "region",
          subject,
          region: leftRegion(contact),
        },
      },
    ],
    defaults: [touch.use, margin],
  }) };

  function prepareArm(
    side: AutoMovieHumanSide,
    fingers: ReturnType<typeof HumanHandShape>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedLimb, IAutoMovieMotionError, null> {
    const limb: `${AutoMovieHumanSide}Arm` = `${side}Arm`;
    const handSlot: number = AutoMovieEngineBoneIndex[`${side}Hand`];
    const elbowSlot: number = AutoMovieEngineBoneIndex[`${side}LowerArm`];
    const shoulderSlot: number = AutoMovieEngineBoneIndex[`${side}UpperArm`];
    const surface: IAutoMovieMotionHumanHand.Surface = meetSurface(
      contact,
      side,
    );
    const local: IAutoMovieMotionHumanHand.IFrame = humanHandPrepareOffset(
      body,
      side,
      surface,
      shape,
    )();
    const place: ReturnType<typeof preparePlaceHumanHandSurface> =
      preparePlaceHumanHandSurface(local.point);
    const readPoint: ReturnType<typeof humanHandPreparePoint> =
      humanHandPreparePoint(body, side, surface, shape);
    const material: ReturnType<typeof preparePoseBones> = preparePoseBones(
      body,
      humanHandFrameBones(body, side, surface),
    );
    const preferred: IAutoMovieQuaternion = meetRotation(
      contact,
      side,
      site.rotation,
    );
    // Roll around the contact normal to keep opposing palms or a palm and
    // dorsum facing each other. At the fingertips, keep the palms down and
    // vary the index approach within their plane.
    const roll: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> =
      AutoMovieEngineQuaternion.prepareAxisAngle(
        contact === "fingertips" ? { x: 0, y: -1, z: 0 } : local.normal,
      );
    const fit: ReturnType<typeof prepareFitHumanLimbKey> = prepareFitHumanLimbKey(
      {
        body,
        limb,
        command: "AutoMovieMotionHumanReach.meet",
        ...(context.work === undefined ? {} : { work: context.work }),
      },
      [{}],
    );
    const stops: IHumanLimbKey[] = [];
    const seeds: IFittedHumanLimbKey[] = [];
    const fixed: IAutoMovieMotionError[] = [];
    for (const indices of rests) {
      const index: number = indices[0]!;
      const { time, bones, pose }: IMeetKey = keys[index]!;
      const hand: IAutoMovieResolvedBone = bones[handSlot]!;
      const key: IHumanLimbKey = {
        type: "stop", time, pose,
        goal: {
          point: hand.worldPosition,
          rotation: hand.worldRotation,
          bend: bones[elbowSlot]!.worldPosition,
        },
      };
      const fitted: ReturnType<typeof fit> = fit(key, index);
      if (!fitted.success) return withContactWarnings(fitted, { warnings: fixed });
      fixed.push(...(fitted.warnings ?? []));
      for (const i of indices) {
        stops[i] = { ...key, time: keys[i]!.time };
        seeds[i] = fitted.value;
      }
    }
    let refusal: IAutoMovieMotionError | undefined;
    candidate: for (const turn of CONTACT_TURNS) {
      const wrist: IAutoMovieMotionHumanHand.IWrist = place(
        site.position,
        turn === 0
          ? preferred
          : AutoMovieEngineQuaternion.multiply(preferred, roll(turn)),
      );
      const notices: IAutoMovieMotionError[] = [...fixed];
      for (const indices of meetings) {
        const index: number = indices[0]!;
        const prepared: ReturnType<typeof stop> = stop(keys[index]!, wrist);
        if (!prepared.success) {
          refusal ??= prepared.errors[0]!;
          continue candidate;
        }
        const attempted: ReturnType<typeof fit> = fit(prepared.value, index);
        if (!attempted.success) {
          const finding: IAutoMovieMotionError = attempted.errors[0]!;
          if (finding.kind !== "reach") return withContactWarnings(attempted, { warnings: notices });
          refusal ??= finding;
          continue candidate;
        }
        notices.push(...(attempted.warnings ?? []));
        for (const i of indices) {
          stops[i] = { ...prepared.value, time: keys[i]!.time };
          seeds[i] = attempted.value;
        }
      }
        const arm: IAutoMovieMotionHumanPreparedLimb = {
          type: "limb",
          limb,
          start: 0,
          end: trackEnd,
          position: prepareHumanCurve({
            type: "vector",
            keys: stops.map(keyHumanLimbPoint),
          }),
          rotation: prepareHumanCurve({
            type: "rotation",
            keys: stops.map(({ time, goal }) => ({
              type: "stop",
              time,
              value: goal.rotation,
            })),
          }),
          swivel: angle((seed: IFittedHumanLimbKey): number => seed.swivel, true),
          twist: angle((seed: IFittedHumanLimbKey): number => seed.twist ?? 0, false),
        };
        function angle(
          value: (seed: IFittedHumanLimbKey) => number,
          wrap: boolean,
        ): IAutoMovieMotionHumanPreparedCurve {
          return radiansHumanCurve(
            prepareHumanCurve({
              type: "scalar",
              angle: wrap,
              keys: stops.map(({ time }, i) => ({
                type: "stop",
                time,
                value: value(seeds[i]!),
              })),
            }),
          );
        }
        const lay: ReturnType<typeof prepareLayPreparedLimb> =
          prepareLayPreparedLimb(body, arm);
        for (const { time, resting, posture } of keys) {
          if (resting) continue;
          const laid: IAutoMovieMotionHumanPosture = lay(time, [], posture);
          const shown: IAutoMoviePose = assemble({
            ...laid,
            joints: { ...laid.joints, ...fingers },
          }).pose;
          const gap: number = AutoMovieEngineVector3.distance(
            readPoint(material(shown)),
            site.position,
          );
          // Give each hand half the budget so their mutual gap also stays
          // within the contact bound.
          if (gap > touch.value / 2) {
            refusal ??= toHumanMotionError({
              performer: subject,
              kind: "reach",
              axis: "site",
              value: gap,
              feasible: { kind: "range", minimum: 0, maximum: touch.value / 2, unit: "m" },
              reason: `the displayed surface misses the shared contact at ${time} s`,
              fix: "move or turn the site to where both hands can meet it",
            }, context.offset + time, site.position);
            continue candidate;
          }
        }
        return { success: true, value: arm, ...(notices.length === 0 ? {} : { warnings: notices }) };
    }
    return withContactWarnings(refuseHumanMotion({
      performer: subject,
      kind: "reach",
      axis: "site",
      value: refusal!.value,
      feasible: refusal!.feasible,
      reason: `${subject}'s ${side} arm cannot meet the site: ${refusal!.reason}`,
      fix: "move or turn the site to where both hands can reach it",
      source: refusal!,
    }, refusal?.location?.filmTime ?? context.offset + ready, site.position), { warnings: fixed });

    function stop(key: IMeetKey, wrist: IAutoMovieMotionHumanHand.IWrist): IAutoMovieResult<IHumanLimbKey, IAutoMovieMotionError, null> {
      const { pose, time, bones }: IMeetKey = key;
      const elbow: IAutoMovieVector3 = bones[elbowSlot]!.worldPosition;
      const shoulder: IAutoMovieVector3 = bones[shoulderSlot]!.worldPosition;
      const distance: number = AutoMovieEngineVector3.distance(
        shoulder,
        wrist.point,
      );
      if (distance > maximum)
        return refuseHumanMotion({
          performer: subject,
          kind: "reach",
          axis: "site",
          value: distance,
          feasible: { kind: "range", minimum: null, maximum, unit: "m" },
          reason: `${subject}'s ${side} wrist exceeds its reach margin at ${time} s`,
          fix: "bring the site nearer the chest",
        }, context.offset + time, wrist.point);
      const pole: IAutoMovieVector3 | null = AutoMovieEngineHingedArmSwivel.natural(
        shoulder,
        wrist.point,
        bones[AutoMovieEngineBoneIndex.head]!.worldPosition,
      );
      return { success: true, value: {
        type: "stop",
        time,
        pose,
        goal: {
          ...wrist,
          bend: pole === null
            ? elbow
            : AutoMovieEngineVector3.add(shoulder, pole),
          reach: "exact",
        },
      } };
    }
  }
}
