import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePrepareChainConstants,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieSkeletonPoseResolution,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanSlot } from "../../authoring/AutoMovieMotionHumanSlot";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import { prepareFrameHumanBone } from "../action-preparation/prepareFrameHumanBone";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import {
  prepareAssembleHumanPosture,
} from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareGripAt } from "../grip/gripPrepareAt";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { verifyHumanDrivenGripKeys } from "../object-articulation/admitHumanDrivenGripKeys";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import type { IPreparedLimbGoal } from "../prepared-track-sampling/IPreparedLimbGoal";
import { prepareReadPosedLimb } from "../prepared-track-sampling/prepareReadPosedLimb";
import { measureCustodyPush } from "../prop-custody/measureCustodyPush";
import type { IHumanLimbKey } from "./IHumanLimbKey";
import type { IContactKey } from "./prepare-custody-push/IContactKey";
import type { IPushCourse } from "./prepare-custody-push/IPushCourse";
import { prepareCourse } from "./prepare-custody-push/prepareCourse";
import { preparePushUnderlay } from "./prepare-custody-push/preparePushUnderlay";
import { prepareHumanJointTrack } from "./prepareHumanJointTrack";
import { prepareHumanLimbTrackResult } from "./prepareHumanLimbTrackResult";

/**
 * Prepare the carrier track and the arms that close on its moving frame. With
 * a set (`IAutoMovieMotionHumanCustody.IPush.set`), the haul's lean grows from
 * the set to its full weight at the start, and each hand travels from where
 * it stands to its handle over the same span, so it closes on the handle of
 * the leaned trunk.
 */
export function prepareCustodyPush<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IPush<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const admission: ReturnType<typeof measureCustodyPush> = measureCustodyPush(context, props);
  if (!admission.success) return admission;
  const measured: typeof admission.value = admission.value;
  const warnings: IAutoMovieMotionError[] = [...(admission.warnings ?? [])];
  function decline(
    failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return warnings.length === 0
      ? failure
      : { ...failure, warnings: [...warnings, ...(failure.warnings ?? [])] };
  }
  const motionEnd: number = props.phases.end;
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.time(props.end);
  const release: number =
    props.release === undefined ? motionEnd : props.phases.time(props.release);
  if (start >= end)
    return decline(refuseHumanMotion({
      kind: "parameter",
      axis: "end",
      value: end,
      feasible: {
        kind: "range",
        minimum: start,
        maximum: motionEnd,
        unit: "s",
        open: "minimum",
      },
      reason: "the carrier must stop after it starts",
      fix: "name a later stop instant",
    }, context.offset + end));
  if (release < end)
    return decline(refuseHumanMotion({
      kind: "parameter",
      axis: "release",
      value: release,
      feasible: { kind: "range", minimum: end, maximum: motionEnd, unit: "s" },
      reason: "the handles are released before the carrier stops",
      fix: "release at or after the stop",
    }, context.offset + release));
  // The set: the lean grows and the hands travel to the handles before the
  // carrier starts.
  const set: number =
    props.set === undefined ? start : props.phases.time(props.set);
  if (set > start)
    return decline(refuseHumanMotion({
      kind: "parameter",
      axis: "set",
      value: set,
      feasible: { kind: "range", minimum: 0, maximum: start, unit: "s" },
      reason: "the hands set on the handles after the carrier starts",
      fix: "name a set instant at or before the start",
    }, context.offset + set));

  const lean: number = measured.effort.lean;
  const beneath: ReturnType<typeof preparePushUnderlay> | undefined =
    lean === 0 || props.path === undefined ? preparePushUnderlay(context, motionEnd) : undefined;
  const courseResult: ReturnType<typeof prepareCourse> = prepareCourse(context, props, {
    start,
    end,
    entry: measured.entry,
    ...(beneath === undefined ? {} : { beneath }),
  });
  if (!courseResult.success) return decline(courseResult);
  warnings.push(...(courseResult.warnings ?? []));
  const course: IPushCourse = courseResult.value;
  // With a set, the lean opens there and is at full weight as the hands
  // close and the carrier starts.
  const leaned: ReturnType<typeof AutoMovieMotionHumanTrunk.lean> | undefined =
    lean === 0
      ? undefined
      : AutoMovieMotionHumanTrunk.lean(context, {
          phases: props.phases,
          start: props.set ?? props.start,
          end: props.end,
          ...(set < start ? { rise: start - set } : {}),
          toward: { type: "heading", azimuth: lean > 0 ? 0 : 180 },
          angle: Math.abs(lean),
        });
  if (leaned?.success === false) return decline(leaned);
  warnings.push(...(leaned?.warnings ?? []));
  const trunk: IAutoMovieMotionHumanPreparedPart = leaned?.value ?? prepareHumanPart({});
  const under: ReturnType<typeof preparePushUnderlay> =
    lean === 0
      ? beneath!
      : preparePushUnderlay(
          AutoMovieMotionHumanAuthoring.over(context, [trunk]),
          motionEnd,
        );
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(context.body);
  function key(time: number, frame: IAutoMovieRigidTransform): IAutoMovieResult<IContactKey, IAutoMovieMotionError, null> {
    const posed: ReturnType<typeof under> = under(time);
    if (!posed.success) return posed;
    const posture: IAutoMovieMotionHumanPosture = posed.value;
    return { ...posed, value: { time, frame, posture, pose: assemble(posture).pose } };
  }
  const keys: IContactKey[] = [];
  for (const time of course.times) {
    const posed: ReturnType<typeof under> = lean === 0 && time === start && course.opening !== undefined
      ? { success: true, value: course.opening } : under(time);
    if (!posed.success) return decline(posed);
    warnings.push(...(posed.warnings ?? []));
    const posture: IAutoMovieMotionHumanPosture = posed.value;
    const frame: ReturnType<typeof course.at> = course.at(
      time, lean === 0 ? posture : time === start ? course.opening : undefined,
    );
    if (!frame.success) return decline(frame);
    warnings.push(...(frame.warnings ?? []));
    keys.push({ time, frame: frame.value, posture, pose: assemble(posture).pose });
  }
  if (release > end) {
    const final: ReturnType<typeof key> = key(release, keys[keys.length - 1]!.frame);
    if (!final.success) return decline(final);
    warnings.push(...(final.warnings ?? []));
    keys.push(final.value);
  }
  const setting: ReturnType<typeof key> | undefined = set < start ? key(set, measured.entry) : undefined;
  if (setting?.success === false) return decline(setting);
  warnings.push(...(setting?.warnings ?? []));
  const setKey: IContactKey | undefined = setting?.value;
  const setFrame: readonly [
    IContactKey,
    IAutoMovieSkeletonPoseResolution.IReading,
  ] | undefined =
    setKey === undefined
      ? undefined
      : [setKey, context.body.poseResolution.read(setKey.pose)];
  // Place the wrist, elbow and fitted angles at the displayed set pose.
  function entered(
    limb: "leftArm" | "rightArm",
    at: IContactKey,
    displayed: IAutoMovieSkeletonPoseResolution.IReading,
  ): IHumanLimbKey {
    const chain: IAutoMoviePrepareChainConstants.IConstants =
      context.body.chains[limb]!;
    const posed: IPreparedLimbGoal = prepareReadPosedLimb(context.body, limb)(
      prepareFrameHumanBone(context.body, chain.parent!)(displayed),
      at.pose,
    );
    const placed: IAutoMovieRigidTransform = bind({
      position: posed.position,
      rotation: posed.rotation,
    });
    const elbow: IAutoMovieRigidTransform = prepareFrameHumanBone(
      context.body,
      chain.chain.lower,
    )(displayed);
    return {
      ...at,
      type: "stop",
      goal: {
        reach: "exact",
        point: placed.position,
        rotation: placed.rotation,
        bend: local(elbow.position),
      },
      fitted: {
        swivel: (posed.swivel * 180) / Math.PI,
        twist: (posed.twist * 180) / Math.PI,
      },
    };
  }
  const input: IAutoMovieMotionHumanPreparedInput = {
    name: `custody.push:${props.carrier}:handles`,
    target: { type: "root", entity: props.carrier },
  };
  const bind: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
    AutoMovieEngineRigidTransform.prepareRelative(measured.entry);
  const local: ReturnType<typeof AutoMovieEngineRigidTransform.prepareLocalPoint> =
    AutoMovieEngineRigidTransform.prepareLocalPoint(measured.entry);
  const stopped: IAutoMovieMotionHumanPropReader = {
    ...measured.reader,
    frame: (): IAutoMovieRigidTransform => measured.entry,
  };
  const gripping: IAutoMovieMotionHumanActionContext = {
    ...context,
    prop: (): IAutoMovieMotionHumanPropReader => stopped,
  };
  const hands: IAutoMovieMotionHumanPreparedPart[] = [];
  for (const [index, { side, site }] of props.handles.entries()) {
    const gripReader: ReturnType<typeof prepareGripAt> = prepareGripAt(gripping, {
        side,
        target: { type: "site", entity: props.carrier, site },
      });
    if (!gripReader.success) return decline(gripReader);
    warnings.push(...(gripReader.warnings ?? []));
    const gripResult: ReturnType<typeof gripReader.value> = gripReader.value(0);
    if (!gripResult.success) return decline(gripResult);
    warnings.push(...(gripResult.warnings ?? []));
    const grip: typeof gripResult.value = gripResult.value;
    const wrist: IAutoMovieRigidTransform = bind({
      position: grip.goal.point,
      rotation: grip.goal.rotation!,
    });
    const goal: IHumanLimbKey["goal"] = {
      reach: "exact",
      point: wrist.position,
      rotation: wrist.rotation,
      bend: local(grip.goal.bend),
      contact: grip.goal.contact!,
      freedom: { type: "fixed" },
    };
    const carries: boolean = index === 0;
    const tracks: IAutoMovieMotionHumanPreparedTrack[] = [];
    // With a set, the hand leaves its entry place at the set, its arm as it
    // stands (its own swivel and twist), and reaches the handle at the start.
    const approach: IHumanLimbKey[] =
      setFrame === undefined ? [] : [entered(`${side}Arm`, ...setFrame)];
    const fitted: ReturnType<typeof prepareHumanLimbTrackResult> =
      prepareHumanLimbTrackResult({
        start: set,
        end: release,
        body: context.body,
        limb: `${side}Arm`,
        input: input.name,
        keys: [
          ...approach,
          ...keys.map(
            (key: IContactKey): IHumanLimbKey => ({
              ...key,
              type: "stop",
              goal,
            }),
          ),
        ],
        command: "AutoMovieMotionHumanCustody.push",
        ...(context.work === undefined ? {} : { work: context.work }),
      });
    if (!fitted.success) return handleFailure(fitted);
    warnings.push(...(fitted.warnings ?? []));
    const limb: IAutoMovieMotionHumanPreparedLimb = fitted.value;
    const handle: IAutoMovieAffordance = measured.reader.prop.affordances!
      .find(({ id }: IAutoMovieAffordance): boolean => id === site)!;
    const contact: ReturnType<typeof verifyHumanDrivenGripKeys> = verifyHumanDrivenGripKeys({
      body: context.body,
      track: limb,
      hand: `${side}Hand`,
      keys,
      point: handle.frame.translation,
      contact: grip.goal.contact!,
      rotation: wrist.rotation,
    }, context.offset);
    if (!contact.success) return handleFailure(contact);
    warnings.push(...(contact.warnings ?? []));
    tracks.push(limb);

    function handleFailure(
      failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
    ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
      return decline({
        ...failure,
        errors: failure.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError =>
          error.kind !== "reach" ? error : {
            ...error,
            path: `handles[${index}]`,
            axis: `handles[${index}]`,
            reason: `${side} hand at "${site}": ${error.reason}`,
            source: error.source ?? error,
            location: error.location ?? { filmTime: context.offset + start },
          }),
      });
    }
    for (const [bone, angles] of Object.entries(grip.closure.joints)) {
      if (angles === undefined) continue;
      tracks.push(
        prepareHumanJointTrack({
          start,
          end: release,
          bone: bone as AutoMovieHumanoidBone,
          blend: "replace",
          angles: [
            {
              type: "stop",
              time: start,
              value: { x: angles[0], y: angles[1], z: angles[2] },
            },
          ],
        }),
      );
    }
    const claim: IAutoMovieMotionHumanPreparedPart =
      AutoMovieMotionHumanSlot.claim(context, {
        phases: props.phases,
        entity: props.carrier,
        site,
        role: "grip",
        side,
        start: props.start,
        end: props.release ?? "after",
      });
    hands.push(prepareHumanPart({
      tracks,
      claims: claim.claims,
      contacts: [
        {
          part: `${side}Hand`,
          kind: "grip",
          start: start / motionEnd,
          end: release / motionEnd,
          support: {
            kind: "prop",
            subject: props.carrier,
            point: site,
            carries,
          },
        },
      ],
      holds:
        props.release === undefined && carries
          ? [
              {
                prop: props.carrier,
                side,
                start: start / motionEnd,
                fingers: grip.closure.joints,
              },
            ]
          : [],
    }));
  }
  const value: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
    trunk,
    prepareHumanPart({
      inputs: course.input === undefined ? [input] : [course.input, input],
      tracks: [course.track],
    }),
    ...hands,
  ]);
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}
