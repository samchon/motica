import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareHumanBoneSurfaceFrame } from "../reference-frames/prepareHumanBoneSurfaceFrame";
import type { IHumanMeetingLinkHand } from "./IHumanMeetingLinkHand";
import type { IHumanMeetingLinkKey } from "./IHumanMeetingLinkKey";
import type { IHumanMeetingLinkSite } from "./IHumanMeetingLinkSite";
import type { IHumanMeetingLinkedFollow } from "./IHumanMeetingLinkedFollow";
import { admitHumanMeetingLinkHand } from "./admitHumanMeetingLinkHand";
import { fitHumanMeetingLinkHand } from "./fitHumanMeetingLinkHand";
import { prepareHumanMeetingBearing } from "./prepareHumanMeetingBearing";
import { prepareHumanMeetingLinkedFollow } from "./prepareHumanMeetingLinkedFollow";
import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";
import { readHumanMeetingLinkTimes } from "./readHumanMeetingLinkTimes";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Prepare one-way hand constraints or a staged segment bearing contact.
 *
 * Store each wrist relative to its site. Use the standard two-bone track to
 * carry that constant offset and read the current site at each sample.
 */
export function prepareHumanMeetingLink<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanMeeting.ILink<Instant>,
  partnerEvents: readonly IAutoMovieMotionEvent[] = [],
  observe?: (requested: readonly AutoMovieHumanoidBone[]) => (film: number) =>
    IAutoMovieResult<IAutoMovieResolvedBones, IAutoMovieMotionError, null>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { body, subject }: IAutoMovieMotionHumanActionContext = context;
  const { phases, partner, holds }: IAutoMovieMotionHumanMeeting.ILink<Instant> =
    props;
  const start: number = phases.time(props.start);
  const end: number = props.end === undefined
    ? phases.end
    : phases.time(props.end);
  if (start < 0 || end <= start || end > phases.end)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "end",
      value: { start, end },
      feasible: { kind: "range", minimum: 0, maximum: phases.end, unit: "s" },
      reason: "the link needs a positive window inside the action",
      fix: "give an end after the start and within the action",
    });
  if (holds.length === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "holds",
      value: 0,
      reason: "the link has no holds",
      fix: "give at least one hold on the partner",
    });
  if (partner === subject)
    return refuseHumanMotion({
      kind: "participant",
      axis: "partner",
      value: partner,
      reason: "a link needs another performer",
      fix: "name a different performer as the partner",
    });
  if (props.compliance !== undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "compliance",
      value: props.compliance,
      reason: "spring compliance needs a base that can replan both performers' foot plants",
      fix: "prepare both roles with AutoMovieMotionHumanMeeting.prepareLinkPair",
    });
  const partnerRead: ReturnType<typeof readHumanPerformerBinding> = readHumanPerformerBinding(
    context,
    partner,
  );
  if (!partnerRead.success) return partnerRead;
  const other: IAutoMovieMotionHumanPerformerReader = partnerRead.value;
  const first: IAutoMovieMotionHumanMeeting.ILinkHold = holds[0]!;
  if (
    (first.effector.type === "elbow" || first.effector.type === "forearm" || first.effector.type === "chest") &&
    partnerEvents.length === 0
  )
    return withContactWarnings(prepareHumanMeetingBearing(context, props, first, first.effector, other, start, end), partnerRead);
  const following: ReturnType<typeof prepareHumanMeetingLinkedFollow<Instant>> | undefined = props.role === "follow"
    ? prepareHumanMeetingLinkedFollow(context, props, start, end)
    : undefined;
  if (following?.success === false) return withContactWarnings(following, partnerRead);
  const follow: IHumanMeetingLinkedFollow | undefined = following?.value;
  const seen: Set<IHumanMeetingLinkHand["bone"]> = new Set();
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [...(partnerRead.warnings ?? []), ...(following?.warnings ?? [])];
  const admitted: IHumanMeetingLinkHand[] = [];
  for (const [index, hold] of holds.entries()) {
    const checked: ReturnType<typeof admitHumanMeetingLinkHand> = admitHumanMeetingLinkHand(context, other, partner, hold, index);
    warnings.push(...(checked.warnings ?? []));
    if (!checked.success) {
      errors.push(...checked.errors);
      continue;
    }
    const hand: IHumanMeetingLinkHand = checked.value;
    if (seen.has(hand.bone))
      errors.push(...refuseHumanMotion({
        kind: "parameter",
        axis: `holds[${index}].effector`,
        value: hand.effector,
        reason: "a hand can keep one linked hold at a time",
        fix: "use a free hand for this hold or remove the duplicate",
      }).errors);
    else {
      seen.add(hand.bone);
      admitted.push(hand);
    }
  }
  if (errors.length !== 0) return failed();
  const margin: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "reach.margin" });
  const touch: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "contact.touch" });
  const { upperArm, forearm }: typeof body.measure = body.measure;
  // The cosine rule bounds extension at the default minimum elbow flexion.
  const reach: number = Math.sqrt(
    upperArm ** 2 + forearm ** 2 +
      2 * upperArm * forearm * Math.cos((margin.value * Math.PI) / 180),
  );
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(
      follow === undefined
        ? context
        : {
            ...context,
            beneath: [...(context.beneath ?? []), follow.part],
          },
      phases.end,
    );
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const times: readonly number[] = readHumanMeetingLinkTimes(
    [...phases.events(), ...partnerEvents],
    context.beneath ?? [],
    follow,
    start,
    end,
  );
  const resolve: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    admitted.flatMap(
      ({ effector: { side }, bone }): AutoMovieHumanoidBone[] => [
        `${side}UpperArm`,
        `${side}LowerArm`,
        bone,
      ],
    ),
  );
  const requested: readonly AutoMovieHumanoidBone[] = [
    ...new Set(admitted.map(({ surface }: IHumanMeetingLinkHand): AutoMovieHumanoidBone => surface.bone)),
  ];
  const receiving: ReturnType<NonNullable<typeof observe>> = observe === undefined
    ? placedBones(other.prepareBones(requested))
    : observe(requested);
  function placedBones(
    read: (film: number) => IAutoMovieResolvedBones,
  ): ReturnType<NonNullable<typeof observe>> {
    return (film: number): IAutoMovieResult<IAutoMovieResolvedBones, IAutoMovieMotionError, null> =>
      ({ success: true, value: read(film) });
  }
  const sites: readonly IHumanMeetingLinkSite[] = admitted.map(
    ({ surface }): IHumanMeetingLinkSite => ({
      bone: AutoMovieEngineBoneIndex[surface.bone],
      place: prepareHumanBoneSurfaceFrame(surface),
    }),
  );
  const keys: IHumanMeetingLinkKey[] = [];
  for (const time of times) {
    const observed: ReturnType<typeof beneath> = beneath(time);
    warnings.push(...(observed.warnings ?? []));
    if (!observed.success) {
      errors.push(...observed.errors);
      continue;
    }
    const posture: IAutoMovieMotionHumanPosture = observed.value;
    const { pose }: ReturnType<typeof assemble> = assemble(posture);
    const received: ReturnType<typeof receiving> = receiving(context.offset + time);
    warnings.push(...(received.warnings ?? []));
    if (!received.success) {
      errors.push(...received.errors);
      continue;
    }
    const partnerBones: IAutoMovieResolvedBones = received.value;
    keys.push({
      time,
      posture,
      pose,
      bones: resolve(pose),
      frames: sites.map(({ bone, place }: IHumanMeetingLinkSite): IAutoMovieRigidTransform =>
        place(partnerBones[bone]!),
      ),
    });
  }
  if (errors.length !== 0) return failed();
  const parts: IAutoMovieMotionHumanPreparedPart[] = [
    ...(follow === undefined ? [] : [follow.part]),
    prepareHumanPart({ defaults: [margin.use, touch.use] }),
  ];
  const beforeHolds: number = parts.length;
  for (const [index, hand] of admitted.entries()) {
    const fitted: ReturnType<typeof fitHumanMeetingLinkHand> = fitHumanMeetingLinkHand(
      context, hand, keys, index, assemble, reach, touch.value,
      props.end === undefined ? Infinity : end,
    );
    warnings.push(...(fitted.warnings ?? []));
    if (!fitted.success) {
      errors.push(...fitted.errors);
      continue;
    }
    const track: IAutoMovieMotionHumanPreparedLimb = fitted.value;
    const shape: ReturnType<typeof AutoMovieMotionHumanHand.shape<Instant>> | undefined =
      hand.kind === "grip"
        ? AutoMovieMotionHumanHand.shape(context, {
            phases,
            side: hand.effector.side,
            shape: "fist",
            start: props.start,
            ...(props.end === undefined ? {} : { end: props.end }),
          })
        : undefined;
    warnings.push(...(shape?.warnings ?? []));
    if (shape?.success === false) {
      errors.push(...shape.errors);
      continue;
    }
    const input: IAutoMovieMotionHumanPreparedInput = {
      name: hand.input,
      target: hand.target,
    };
    parts.push(prepareHumanPart({
      tracks: [track, ...(shape?.value.tracks ?? [])],
      inputs: [input],
      contacts: [{
        part: hand.bone,
        kind: hand.kind,
        ...(hand.region === undefined ? {} : { region: hand.region }),
        start: start / phases.end,
        end: end / phases.end,
        support: { kind: "person", type: "region", subject: partner, region: hand.site },
        ...(hand.kind === "bear" ? { load: 0 } : {}),
      }],
    }));
  }
  return errors.length === 0
    ? { success: true, value: joinHumanParts(parts), ...(warnings.length === 0 ? {} : { warnings }) }
    : failed(parts.length > beforeHolds ? joinHumanParts(parts) : undefined);

  function failed(prepared?: IAutoMovieMotionHumanPreparedPart): IAutoMovieResult.IFailure<IAutoMovieMotionHumanPreparedPart | null, IAutoMovieMotionError> {
    return { success: false, value: prepared ?? follow?.part ?? null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
  }
}
