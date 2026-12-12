import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanContactFreedom } from "../../../authoring/AutoMovieMotionHumanContactFreedom";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import type { IHelmetHandApproach } from "../../apparel/overhead/IHelmetHandApproach";
import { verifyHumanDrivenGripKeys } from "../../object-articulation/admitHumanDrivenGripKeys";
import type { IHumanLimbKey } from "../IHumanLimbKey";
import { prepareHumanJointTrack } from "../prepareHumanJointTrack";
import { prepareHumanLimbTrackResult } from "../prepareHumanLimbTrackResult";
import type { IShareBinding } from "./IShareBinding";
import type { IShareFitKey } from "./IShareFitKey";
import type { IShareHands } from "./IShareHands";
import type { IShareHolder } from "./IShareHolder";
import { handTimes } from "./handTimes";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/** Fit the arm's branches at keys and bind its fixed wrist and finger poses. */
export function prepareHand<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IShare<Instant>,
  setup: IShareHands,
  holder: IShareHolder,
  bound: IShareBinding,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { side, site, start, end, startsHeld, continues, index }: IShareHolder =
    holder;
  const hand: "leftHand" | "rightHand" = `${side}Hand`;
  const arm: "leftArm" | "rightArm" = `${side}Arm`;
  const approach: IHelmetHandApproach | undefined =
    setup.approach?.hand(side, site, bound.wrist);
  const times: readonly number[] = handTimes(setup, holder);
  const instants: IShareFitKey[] = times.map(setup.at);
  const freedom: AutoMovieMotionHumanContactFreedom.Read | undefined =
    holder.freedom === undefined || holder.freedom.type === "fixed"
      ? undefined
      : AutoMovieMotionHumanContactFreedom.prepareAt(context, holder.freedom);
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const keys: IHumanLimbKey[] = [];
  for (const { time, frame, pose } of instants) {
    const resolved: ReturnType<AutoMovieMotionHumanContactFreedom.Read> | undefined = freedom?.(
      time,
      AutoMovieEngineRigidTransform.preparePoint(frame)(site.frame.translation),
      AutoMovieEngineQuaternion.multiply(frame.rotation, bound.wrist.rotation),
    );
    if (resolved?.warnings !== undefined) warnings.push(...resolved.warnings.map(located));
    if (resolved?.success === false) {
      errors.push(...resolved.errors.map(located));
      continue;
    }
    // The pole hangs down in the world, including when the load turns over.
    const down: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.inverse(frame.rotation),
      { x: 0, y: -context.body.measure.forearm, z: 0 },
    );
    keys.push({
      time,
      frame,
      pose,
      type: "stop",
      ...(freedom === undefined ? {} : { retainFittedWrist: true }),
      goal: {
        point: bound.wrist.position,
        rotation: bound.wrist.rotation,
        bend: AutoMovieEngineVector3.add(bound.wrist.position, down),
        contact: bound.contact,
        reach: "exact",
        freedom: resolved?.value ?? { type: "fixed" },
      },
    });
  }
  if (errors.length !== 0) return { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
  const tracks: IAutoMovieMotionHumanPreparedTrack[] = [];
  const fittedTrack: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
    start: approach === undefined ? start : 0,
    end,
    body: context.body,
    limb: arm,
    input: setup.input.name,
    keys: approach === undefined ? keys : [...approach.keys, ...keys],
    command: "AutoMovieMotionHumanCustody.share",
    ...(context.work === undefined ? {} : { work: context.work }),
  });
  warnings.push(...(fittedTrack.warnings ?? []));
  if (!fittedTrack.success) return { ...fittedTrack, errors: fittedTrack.errors.map(located), ...(warnings.length === 0 ? {} : { warnings }) };
  const track: IAutoMovieMotionHumanPreparedLimb = fittedTrack.value;
  const fitted: ReturnType<typeof verifyHumanDrivenGripKeys> = verifyHumanDrivenGripKeys({
    body: context.body,
    track,
    hand,
    keys: instants,
    ...(freedom === undefined ? {} : { freedoms: keys.map((key: IHumanLimbKey): IHumanLimbKey["goal"]["freedom"] => key.goal.freedom) }),
    point: site.frame.translation,
    contact: bound.contact,
    rotation: bound.wrist.rotation,
  }, context.offset);
  warnings.push(...(fitted.warnings ?? []));
  if (!fitted.success) return { ...fitted, errors: fitted.errors.map(located), warnings };
  if (setup.approach === undefined) tracks.push(track);
  else
    tracks.push(
      { ...track, end: start, input: setup.approach.input.name },
      { ...track, start },
    );
  function located(source: IAutoMovieMotionError): IAutoMovieMotionError {
    return toHumanMotionError({
      ...source,
      performer: source.performer || context.subject,
      axis: `holders[${index}].${source.axis}`,
      reason: `${context.subject}'s ${side} grip at "${site.id}": ${source.reason}`,
      source,
    }, source.location?.filmTime ?? context.offset + start, source.location?.point, source.severity);
  }
  for (const [bone, angles] of Object.entries(bound.fingers)) {
    if (angles === undefined) continue;
    tracks.push(
      prepareHumanJointTrack({
        start: approach === undefined ? start : 0,
        end,
        bone: bone as AutoMovieHumanoidBone,
        blend: "replace",
        angles: approach?.fingers(bone as AutoMovieHumanoidBone, angles) ?? [
          {
            type: "stop",
            time: start,
            value: { x: angles[0], y: angles[1], z: angles[2] },
          },
        ],
      }),
    );
  }
  const from: number = start / props.phases.end;
  const value: ReturnType<typeof prepareHumanPart> = prepareHumanPart({
    tracks,
    contacts: [{
      part: hand,
      kind: "grip",
      start: from,
      end: end / props.phases.end,
      support: {
        kind: "prop",
        subject: props.prop,
        point: site.id,
        // Let placement take over an entry hold on the same side. The prop's
        // independent course has precedence over the contact's carrier.
        carries: true,
      },
    }],
    claims: [{
      entity: props.prop,
      site: site.id,
      holder: { entity: context.subject, effector: hand },
      role: "grip",
      start,
      end: continues ? Infinity : end,
    }],
    holds: continues
      ? [{
          prop: props.prop,
          side,
          start: from,
          fingers: bound.fingers,
          ...(startsHeld && context.entry.uses[side] !== undefined
            ? { use: context.entry.uses[side] }
            : {}),
        }]
      : [],
  });
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}
