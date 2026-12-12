import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanReach,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import {
  prepareAssembleHumanPosture,
} from "../body-kinematics/prepareAssembleHumanPosture";
import { humanAuditModelSegments } from "../collider-audit/humanAuditModelSegments";
import {
  prepareAlignHumanHandSurface,
} from "../hand-kinematics/prepareAlignHumanHandSurface";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { frameBones as humanHandFrameBones } from "../hand-placement/human-hand/frameBones";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { preparePoint as humanHandPreparePoint } from "../hand-placement/human-hand/preparePoint";
import {
  preparePlaceHumanHandSurface,
} from "../hand-placement/preparePlaceHumanHandSurface";
import { prepareTouchPartnerRest } from "../partner-contact/prepareTouchPartnerRest";
import { prepareLayPreparedLimb } from "../prepared-track-sampling/prepareLayPreparedLimb";
import { prepareStrikingRegion } from "../striking-body/prepareStrikingRegion";
import type { IHumanLimbKey } from "./IHumanLimbKey";
import { readPartner } from "./prepare-human-reach-wrap/readPartner";
import { unreachable } from "./prepare-human-reach-wrap/unreachable";
import { unsupported } from "./prepare-human-reach-wrap/unsupported";
import { prepareFitHumanLimbKey } from "./prepareFitHumanLimbKey";
import { prepareHumanCurve } from "./prepareHumanCurve";
import { prepareHumanJointTrack } from "./prepareHumanJointTrack";
import { radiansHumanCurve } from "./radiansHumanCurve";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

interface IWrapKey {
  point: IAutoMovieVector3;
  rotation: IAutoMovieQuaternion;
  swivel: number;
  twist: number;
}

/**
 * Prepare a rear embrace on a fixed partner's displayed chest. Use the neutral
 * `embraceFromBehind` convention of an inward-facing flat palm and its
 * existing partition of the partner's audited colliders. The ordinary
 * limb track prepares the swivel at the flank and chest before playback.
 */
export function prepareHumanReachWrap<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IWrap<Instant>,
  maximum: number,
  margin: IAutoMovieMotionHumanDefault.IUse,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { body, entry } = context;
  const { phases, sides, partner } = props;
  const duration: number = phases.end;
  const contact: number = phases.time(props.time);
  const release: number =
    props.end === undefined ? duration : phases.time(props.end);
  if (contact <= 0 || release <= contact || duration < release)
    return unsupported("time", { contact, release, duration },
      "the embrace needs time to approach and a positive contact window",
      "put the contact after the start and the release after contact within the action");
  if (sides.length !== 1)
    return unsupported("sides", sides,
      "a two-arm wrap needs a shared fit for the hands and forearms",
      "name one wrapping arm");
  const side: AutoMovieHumanSide = sides[0]!;
  if ((props.hands ?? "rest") !== "rest")
    return unsupported("hands", props.hands, "a clasp needs a shared two-hand closing trajectory",
      "choose resting palms");
  if ((props.height ?? "chest") !== "chest")
    return unsupported("height", props.height, "this wrap takes its palm contacts from the chest",
      "use chest height");
  if (props.from === "front")
    return unsupported("from", props.from, "the prepared flank route is for an embrace from behind",
      "stage the actor behind the partner");
  const gap: IAutoMovieMotionHumanDefault.INumbered | undefined =
    props.clearance === undefined
      ? AutoMovieMotionHumanDefaults.number(context, {
          key: "clearance.partner",
        })
      : undefined;
  const clearance: number = props.clearance ?? gap!.value;
  if (clearance < 0)
    return unsupported("clearance", clearance, "the extra gap is a nonnegative distance",
      "give the gap in metres at or above zero");
  if (clearance >= maximum)
    return unreachable(partner, clearance, "the requested gap uses the arm's entire reach", maximum);
  const heldProp: string | undefined = entry.holds[side];
  if (heldProp !== undefined)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "affordance",
      axis: "sides",
      value: heldProp,
      reason: `${context.subject}'s ${side} hand holds ${heldProp}`,
      fix: "free that hand before wrapping the arm",
    }, context.offset);

  const resolved: ReturnType<typeof readPartner> = readPartner(
    context,
    partner,
  );
  if (!resolved.success) return resolved;
  const other: IAutoMovieMotionHumanPerformerReader = resolved.value;
  const segments: readonly AutoMovieHumanoidBone[] = humanAuditModelSegments(
    other.body,
  );
  const chest = other.body.surfaces.regions.sternum.bone;
  const left: boolean = side === "left";
  const region = left ? "chestLeft" : "chestRight";
  const pair = [`${side}UpperArm`, `${side}LowerArm`, `${side}Hand`] as const;
  const requested: readonly AutoMovieHumanoidBone[] = [...new Set([
    ...segments,
    chest,
    pair[0],
    other.body.surfaces.regions[region].bone,
  ])];
  const readBones: (t: number) => IAutoMovieResolvedBones =
    other.prepareBones(requested);
  const bones: IAutoMovieResolvedBones = readBones(context.offset + contact);
  const approach: number = contact / 2;
  const retract: boolean = release < duration;
  const retreat: number = release + (duration - release) / 2;
  for (const time of [
    0,
    approach,
    (contact + release) / 2,
    release,
    ...(retract ? [retreat, duration] : []),
  ]) {
    const next: IAutoMovieResolvedBones = readBones(context.offset + time);
    const moving: boolean = requested.some((bone): boolean => {
      const left = bones[AutoMovieEngineBoneIndex[bone]]!;
      const right = next[AutoMovieEngineBoneIndex[bone]]!;
      return AutoMovieEngineVector3.distance(left.worldPosition, right.worldPosition) >
        AutoMovieEngineFilmTolerance.REFINEMENT ||
        AutoMovieEngineQuaternion.angle(left.worldRotation, right.worldRotation) >
        (AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI) / 180;
    });
    if (moving)
      return refuseHumanMotion({
        performer: context.subject,
        kind: "participant",
        axis: "partner",
        value: partner,
        reason: `the displayed partner moves at ${time} s of a fixed embrace`,
        fix: "stage a still partner through the approach, hold and withdrawal",
      }, context.offset + time);
  }
  const chestBone = bones[AutoMovieEngineBoneIndex[chest]]!;
  const front = AutoMovieEngineQuaternion.rotateVector(
    chestBone.worldRotation,
    { x: 0, y: 0, z: 1 },
  );
  const leftward = AutoMovieEngineQuaternion.rotateVector(
    chestBone.worldRotation,
    { x: 1, y: 0, z: 0 },
  );
  if (AutoMovieEngineVector3.dot(
    AutoMovieEngineVector3.subtract(entry.posture.root, chestBone.worldPosition), front,
  ) >= 0)
    return unsupported("from", props.from, "the entry is on the partner's front side",
      "stage the actor behind the partner");
  const ownBones: IAutoMovieResolvedBones = body.poseResolution.prepareBones(pair).map(
    entry.pose,
  );
  const assemble = prepareAssembleHumanPosture(body);
  const tracks: IAutoMovieMotionHumanPreparedTrack[] = [];
  const trackEnd: number = retract ? duration : Infinity;
  const limb = `${side}Arm` as const;
  const { point, normal } = prepareStrikingRegion(other.body, region)(bones);
  const out = AutoMovieEngineVector3.scale(leftward, left ? 1 : -1);
  const palm = humanHandPrepareOffset(body, side, "palm", "flat")();
  const turn = prepareAlignHumanHandSurface(palm)({
    normal: AutoMovieEngineVector3.scale(normal, -1),
    forward: AutoMovieEngineVector3.scale(out, -1),
  });
  const wrist = preparePlaceHumanHandSurface(palm.point)(point, turn);
  const keep = prepareTouchPartnerRest(other.body, segments, region, body.measure.hand)(bones)();
  const shoulder = ownBones[AutoMovieEngineBoneIndex[pair[0]]]!.worldPosition;
  const arm = bones[AutoMovieEngineBoneIndex[pair[0]]]!.worldPosition;
  const hand = ownBones[AutoMovieEngineBoneIndex[pair[2]]]!;
  const elbow = ownBones[AutoMovieEngineBoneIndex[pair[1]]]!.worldPosition;
  // Take the outer route past the two arm radii at the partner's shoulder.
  const room: number =
    clearance + body.measure.forearmRadius + other.body.measure.upperArmRadius;
  const fromWrist = AutoMovieEngineVector3.subtract(arm, wrist.point);
  const flank = AutoMovieEngineVector3.addScaled(
    AutoMovieEngineVector3.addScaled(
      wrist.point,
      out,
      room + Math.max(0, AutoMovieEngineVector3.dot(fromWrist, out)),
    ),
    front,
    Math.min(0, AutoMovieEngineVector3.dot(fromWrist, front)) + room,
  );
  const bend = AutoMovieEngineVector3.addScaled(
    flank,
    out,
    body.measure.forearmRadius,
  );
  for (const target of [flank, wrist.point]) {
    const distance: number = AutoMovieEngineVector3.distance(shoulder, target);
    if (distance > maximum)
      return unreachable(partner, distance, `the ${side} wrist exceeds its reach margin`, maximum);
  }
  const start: IHumanLimbKey["goal"] = {
    point: hand.worldPosition,
    rotation: hand.worldRotation,
    bend: elbow,
  };
  const route: IHumanLimbKey["goal"] = {
    point: flank,
    rotation: hand.worldRotation,
    bend,
    reach: "exact",
    clear: [...keep.clear, ...keep.rests],
    clearance,
  };
  const held: IHumanLimbKey["goal"] = {
    ...wrist,
    bend,
    reach: "exact",
    contact: palm.point,
    ...keep,
    clearance,
  };
  const fit: ReturnType<typeof prepareFitHumanLimbKey> = prepareFitHumanLimbKey({
    body,
    limb,
    command: "AutoMovieMotionHumanReach.wrap",
    ...(context.work === undefined ? {} : { work: context.work }),
  }, [{}, { retainFittedWrist: true }]);
  // Fit each distinct stationary pose once. The hold and withdrawal reuse
  // those exact wrist positions and swivel branches in reverse clock order.
  function stop(time: number, goal: IHumanLimbKey["goal"], index: number): IAutoMovieResult<IWrapKey, IAutoMovieMotionError, null> {
    const fitted: ReturnType<typeof fit> = fit(
      {
        type: "stop",
        time,
        goal,
        pose: entry.pose,
        ...(goal === held ? { retainFittedWrist: true } : {}),
      },
      index,
    );
    if (!fitted.success) {
      const finding: IAutoMovieMotionError = fitted.errors[0]!;
      if (finding.kind !== "reach") return fitted;
      const failure: ReturnType<typeof unreachable> = unreachable(
        partner, finding.value, `the ${side} arm cannot follow the flank route: ${finding.reason}`, undefined, finding,
      );
      return { ...fitted, errors: [...failure.errors, ...fitted.errors.slice(1)] };
    }
    const seed: Extract<ReturnType<typeof fit>, { success: true }>["value"] = fitted.value;
    return { ...fitted, value: {
      point: seed.wrist?.position ?? goal.point,
      rotation: seed.wrist?.rotation ?? goal.rotation,
      swivel: seed.swivel,
      twist: seed.twist ?? 0,
    } };
  }
  const opened: ReturnType<typeof stop> = stop(0, start, 0);
  if (!opened.success) return opened;
  const rounded: ReturnType<typeof stop> = stop(approach, route, 1);
  if (!rounded.success) return rounded;
  const contacted: ReturnType<typeof stop> = stop(contact, held, 2);
  if (!contacted.success) return contacted;
  const open: IWrapKey = opened.value;
  const around: IWrapKey = rounded.value;
  const settled: IWrapKey = contacted.value;
  const keys: readonly (IWrapKey & { time: number })[] = [
    { time: 0, ...open },
    { time: approach, ...around },
    { time: contact, ...settled },
    { time: release, ...settled },
    ...(retract ? [{ time: retreat, ...around }, { time: duration, ...open }] : []),
  ];
  const track: IAutoMovieMotionHumanPreparedLimb = {
      type: "limb",
      limb,
      start: 0,
      end: trackEnd,
      position: prepareHumanCurve({
        type: "vector",
        keys: keys.map(({ time, point }) => ({ type: "stop", time, value: point })),
      }),
      rotation: prepareHumanCurve({
        type: "rotation",
        keys: keys.map(({ time, rotation }) => ({ type: "stop", time, value: rotation })),
      }),
      swivel: radiansHumanCurve(prepareHumanCurve({
        type: "scalar", angle: true,
        keys: keys.map(({ time, swivel }) => ({ type: "stop", time, value: swivel })),
      })),
      twist: radiansHumanCurve(prepareHumanCurve({
        type: "scalar",
        keys: keys.map(({ time, twist }) => ({ type: "stop", time, value: twist })),
      })),
  };
  const fingers = HumanHandShape(side, "flat");
  const laid = prepareLayPreparedLimb(body, track)(contact, [], entry.posture);
  const display = assemble({
    ...laid,
    joints: { ...laid.joints, ...fingers },
  }).pose;
  const readPalm = humanHandPreparePoint(body, side, "palm", "flat");
  const displayed = body.poseResolution.prepareBones(humanHandFrameBones(body, side, "palm")).map(
    display,
  );
  const distance: number = AutoMovieEngineVector3.distance(
    readPalm(displayed),
    point,
  );
  if (distance > AutoMovieEngineFilmTolerance.SITE)
    return unreachable(partner, distance, `the displayed ${side} palm misses its chest site`, AutoMovieEngineFilmTolerance.SITE);
  tracks.push(track);
  for (const [bone, angles] of Object.entries(fingers))
    tracks.push(prepareHumanJointTrack({
      start: 0, end: trackEnd, bone: bone as AutoMovieHumanoidBone, blend: "replace",
      angles: [{ type: "stop", time: contact, value: { x: angles![0], y: angles![1], z: angles![2] } }],
      weight: [
        { type: "stop", time: 0, value: 0 },
        { type: "stop", time: approach, value: 1 },
        { type: "stop", time: release, value: 1 },
        ...(retract ? [{ type: "stop" as const, time: duration, value: 0 }] : []),
      ],
    }));
  const contactWindow: IAutoMovieMotionHumanContactWindow = {
    part: left ? "leftHand" : "rightHand",
    region: left ? "palmLeft" : "palmRight",
    kind: "bear",
    load: 0,
    start: contact / duration,
    end: release / duration,
    support: { kind: "person", type: "region", subject: partner, region },
  };
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(resolved.warnings ?? []),
    ...(opened.warnings ?? []),
    ...(rounded.warnings ?? []),
    ...(contacted.warnings ?? []),
  ];
  return { success: true, ...(warnings.length === 0 ? {} : { warnings }), value: prepareHumanPart({
    tracks,
    contacts: [contactWindow],
    events: [{ name: props.time, time: contact }],
    defaults: gap === undefined ? [margin] : [gap.use, margin],
  }) };
}
