import {
  AutoMovieEngineAffordanceArticulation,
  AutoMovieEngineHumanoidJointAxes,
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineKinematics,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieAffordance,
  IAutoMovieBone,
  IAutoMovieFitDigitToTarget,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieJointPose,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanManipulate,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieSkeleton,
  IAutoMovieSkeletonTopology,
  IAutoMovieVector3,
} from "@automovie/interface";

import { FADE as HUMAN_SEGMENT_CLOCK_FADE } from "../action-placement/human-segment-clock/FADE";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { readHumanDigitBones } from "../hand-kinematics/readHumanDigitBones";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { readHumanHeldPoint } from "../held-prop/prepareHumanHeldPoint";
import { prepareBlendHumanJointBetween } from "../joint-interpolation/prepareBlendHumanJointBetween";
import { prepareMotionIntervalProgress } from "../phase-clock/prepareMotionIntervalProgress";
import { prepareJitter as humanSkillPrepareJitter } from "../striking-timing/human-skill/prepareJitter";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Plan keyed presses by the free thumb of the hand that holds a prop.
 *
 * The carrier keeps the existing rigid hold and finger joints. Each press is
 * fitted once in the holding hand's frame, so the contact moves with the prop
 * as the carrier moves. The thumb returns through its entrance configuration
 * between contacts. This release path assumes the grip leaves the thumb free
 * and its entrance configuration clear of the pressing sites. A site without
 * authored or mechanical travel is pressed on its surface. Omitted times use
 * the average thumb-tap interval of Trudeau et al. (2012), varied by the
 * action's seeded proficiency. Authored times are seconds from the overlay's
 * start. The first press must follow the overlay's entrance fade.
 * Parameter context: The overlay's entry, held prop and ordered contact sites.
 * Returns: A thumb-only plan with one press event per site.
 * When the hand is empty, a site or thumb is absent, the
 * sequence is invalid, or a site is outside the thumb's usable reach.
 */
export function manipulateHeld(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanManipulate.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  const side: AutoMovieHumanSide =
    context.entry.holds.left === context.params.prop ? "left" : "right";
  const gripAtEntry: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(
    context,
    side,
    context.params.prop,
  );
  if (!gripAtEntry.success) return gripAtEntry;
  const held: NonNullable<typeof gripAtEntry.value> = gripAtEntry.value;
  const prop: IAutoMovieMotionHumanProp = context.prop(held.prop).prop;
  if (
    prop.fixed === true ||
    prop.motion !== undefined ||
    context.entry.from?.motion.contacts.some(
      (window): boolean =>
        window.part === `${side}Hand` &&
        window.kind === "grip" &&
        window.support.kind === "prop" &&
        window.support.subject === held.prop &&
        // The prepared posture adapter copies legacy contacts in full.
        "inHand" in window &&
        window.inHand !== undefined,
    ) === true
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: held.prop,
      reason: "the thumb overlay requires a rigid prop offset in the hand",
      fix: "end the prop's independent or in-hand movement before the overlay",
    }, context.offset);
  const contacts: readonly IAutoMovieMotionHumanManipulate.IContact[] =
    context.params.contacts ?? [];
  if (contacts.length === 0 || context.params.text !== undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "contacts",
      value: contacts.length,
      reason: "a held-prop thumb overlay needs named contact sites",
      fix: "supply the prop's affordance ids as contacts",
    }, context.offset);
  const timed: boolean = contacts[0]!.time !== undefined;
  if (
    contacts.some(
      (contact: IAutoMovieMotionHumanManipulate.IContact): boolean =>
        (contact.time !== undefined) !== timed,
    )
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "contacts.at",
      value: timed,
      reason: "explicit press times must be supplied for every contact",
      fix: "give every contact a time or omit every time",
    }, context.offset);

  // The wrist is the local origin. Its three descendants keep the original
  // bind offsets and constraints, so their fit never evaluates another limb.
  const hand: AutoMovieHumanoidBone = `${side}Hand`;
  const bones: AutoMovieHumanoidBone[] = readHumanDigitBones(side, "Thumb");
  // The three bones of the thumb, named once for both filters below.
  const [metacarpal, proximal, distal]: readonly AutoMovieHumanoidBone[] = bones;
  function isThumb(name: AutoMovieHumanoidBone | undefined): boolean {
    return name === metacarpal || name === proximal || name === distal;
  }
  const chain: IAutoMovieBone[] = context.body.skeleton.bones.filter(
    (bone: IAutoMovieBone): boolean => bone.bone === hand || isThumb(bone.bone),
  );
  const tip: IAutoMovieHumanoidSurfaces.IFrame =
    context.body.surfaces.regions[
      side === "left" ? "thumbTipLeft" : "thumbTipRight"
    ];
  if (chain.length !== bones.length + 1 || tip === undefined)
    return refuseHumanMotion({
      kind: "participant",
      axis: "thumb",
      value: side,
      reason: "the holding thumb needs its joints and fingertip surface",
      fix: "use a rig with a complete thumb on the holding hand",
    }, context.offset);
  const skeleton: IAutoMovieSkeleton = {
    id: context.body.skeleton.id,
    bones: chain.map((bone: IAutoMovieBone): IAutoMovieBone =>
      bone.bone === hand
        ? { ...bone, parent: null, rest: AutoMovieEngineTransform.identity() }
        : bone,
    ),
  };
  const topology: IAutoMovieSkeletonTopology =
    AutoMovieEngineKinematics.indexSkeletonTopology(skeleton);
  const grip: IAutoMovieVector3 = humanHandPrepareOffset(
    context.body,
    side,
    "grip",
  )().point;
  const pointOf: ReturnType<typeof readHumanHeldPoint> =
    readHumanHeldPoint(held);
  const jitter: ReturnType<typeof humanSkillPrepareJitter> =
    humanSkillPrepareJitter(context.skill);
  const fitThumb: ReturnType<typeof AutoMovieEngineKinematics.prepareFitDigitToTarget> =
    AutoMovieEngineKinematics.prepareFitDigitToTarget({
      skeleton,
      topology,
      bones,
      effector: tip,
      jointAxes: AutoMovieEngineHumanoidJointAxes,
      restFrames: AutoMovieEngineHumanoidRestFrame,
    });
  const entry: IAutoMovieJointPose[] = context.entry.pose.joints.filter(
    (joint: IAutoMovieJointPose): boolean => isThumb(joint.bone),
  );
  const rest: IKnot["angles"] = anglesOf(bones, entry);
  const pressTimes: number[] = [];
  const knots: IKnot[] = [{ time: 0, angles: rest }];
  let seed: IAutoMoviePose = {
    skeleton: skeleton.id,
    root: null,
    joints: entry,
  };
  let next: number = HUMAN_SEGMENT_CLOCK_FADE + TAP_INTERVAL;

  for (const [index, contact] of contacts.entries()) {
    const time: number = contact.time ?? next;
    const previous: number | undefined = pressTimes.at(-1);
    if (
      time < HUMAN_SEGMENT_CLOCK_FADE ||
      (previous !== undefined && time <= previous)
    )
      return failed(refuseHumanMotion({
        kind: "parameter",
        axis: "contacts.at",
        value: time,
        reason:
          "press times must follow the entrance fade and increase strictly",
        fix: "use increasing times or use the seeded tap interval",
      }, context.offset + time));
    if (
      (contact.hand !== undefined && contact.hand !== side) ||
      (contact.digit !== undefined && contact.digit !== "thumb")
    )
      return failed(refuseHumanMotion({
        kind: "channel",
        axis: "contacts",
        value: contact.site,
        reason: "the overlay claims only the holding thumb",
        fix: "use the thumb of the hand holding the prop",
      }, context.offset + time));
    const contactPoint: ReturnType<typeof pointOf> = pointOf(contact.site, context.offset + time);
    if (!contactPoint.success) return failed(contactPoint);
    const site: IAutoMovieMotionHumanHeld.IPointResult = contactPoint.value;
    const affordance: IAutoMovieAffordance = held.affordances.find(
      (candidate: IAutoMovieAffordance): boolean =>
        candidate.id === contact.site,
    )!;
    if (
      prop.point !== undefined ||
      (prop.articulate !== undefined &&
        (affordance.rides !== undefined ||
          AutoMovieEngineAffordanceArticulation.KINDS.includes(
            affordance.kind,
          )))
    )
      return failed(refuseHumanMotion({
        kind: "affordance",
        axis: "contacts.site",
        value: contact.site,
        reason: "the held thumb needs a site fixed to the prop frame",
        fix: "target a rigid site or drive the articulation with an operation",
      }, context.offset + time));
    const depth: number = contact.depth ?? affordance.travel ?? 0;
    if (depth < 0)
      return failed(refuseHumanMotion({
        kind: "parameter",
        axis: "contacts.depth",
        value: depth,
        reason: "the site's travel must be nonnegative",
        fix: "give the site's measured travel in metres",
      }, context.offset + time));
    const target: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      grip,
      AutoMovieEngineVector3.add(
        site.point,
        AutoMovieEngineVector3.scale(site.direction, -depth),
      ),
    );
    const fit: IAutoMovieFitDigitToTarget.IResult = fitThumb(
      seed,
      target,
      AutoMovieEngineVector3.scale(site.direction, -1),
    );
    if (fit.residual > CONTACT_BOUND)
      return failed(refuseHumanMotion({
        kind: "reach",
        axis: "contacts.site",
        value: contact.site,
        reason: `the holding thumb misses ${contact.site} by ${(fit.residual * 1000).toFixed(1)} mm`,
        fix: "choose a reachable site or change the prop's grip",
      }, context.offset + time));

    if (previous !== undefined)
      knots.push({ time: (previous + time) / 2, angles: rest });
    knots.push({ time, angles: anglesOf(bones, fit.joints) });
    pressTimes.push(time);
    seed = { ...seed, joints: fit.joints };
    if (!timed)
      next = time + jitter(context.random(`press${index}`), TAP_INTERVAL);
  }
  return { success: true, value: finish() };

  function failed(
    result: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
  ): IAutoMovieResult.IFailure<IAutoMovieMotionHumanActionPlan | null, IAutoMovieMotionError> {
    return pressTimes.length === 0 ? result : { ...result, value: finish() };
  }

  function finish(): IAutoMovieMotionHumanActionPlan {
    const duration: number =
      pressTimes.at(-1)! + TAP_INTERVAL + HUMAN_SEGMENT_CLOCK_FADE;
    knots.push({ time: duration, angles: rest });
    const body: IAutoMovieMotionHumanBody = { ...context.body, skeleton };
    const posture: IAutoMovieMotionHumanPosture = context.entry.posture;
    const blends: readonly ReturnType<typeof prepareBlendHumanJointBetween>[] = bones.map((bone) => prepareBlendHumanJointBetween(body, bone));
    const segmentAt: (t: number) => number =
      AutoMovieEngineKeyframeSearch.prepareSegment(
        knots.length,
        (index: number): number => knots[index]!.time,
        "next",
      );
    const segments: readonly ((t: number) => IAutoMovieMotionHumanPosture["joints"])[] = knots.slice(0, -1).map((before, index) => {
      const after: IKnot = knots[index + 1]!;
      const progress: ReturnType<typeof prepareMotionIntervalProgress> = prepareMotionIntervalProgress(before.time, after.time);
      const read: readonly ReturnType<ReturnType<typeof prepareBlendHumanJointBetween>>[] = blends.map((blend, joint) =>
        blend(before.angles[joint]!, after.angles[joint]!),
      );
      return (t: number): IAutoMovieMotionHumanPosture["joints"] => {
        const ratio: number = progress(t);
        const joints: IAutoMovieMotionHumanPosture["joints"] = {};
        bones.forEach((bone: AutoMovieHumanoidBone, index: number): void => {
          joints[bone] = read[index]!(ratio);
        });
        return joints;
      };
    });
    return {
      end: duration,
      events: pressTimes.map(
        (time: number, index: number): IAutoMovieMotionEvent => ({
          name: `press${index + 1}`,
          time,
        }),
      ),
      contacts: [],
      channels: [`${side}Thumb`],
      posture: (t: number): IAutoMovieMotionHumanPosture => ({
        ...posture,
        joints: segments[segmentAt(t)]!(t),
        digits: {},
      }),
    };
  }
}

/**
 * Midpoint of the outward and inward tap means, seconds. Trudeau et al. (2012),
 * doi:10.1177/0018720811423660, measured 0.28 s and 0.30 s.
 */
const TAP_INTERVAL: number = (0.28 + 0.3) / 2;

/**
 * Maximum fingertip error, metres, from the keyed-contact specification.
 */
const CONTACT_BOUND: number = 0.002;

/**
 * One sampled configuration of the three thumb joints.
 */
interface IKnot {
  /**
   * Time from the overlay's start, seconds.
   */
  time: number;

  /**
   * Clinical angles in the same joint order as the isolated thumb rig.
   */
  angles: readonly (readonly [number, number, number])[];
}

/**
 * Read the samples in rig order, with absent joints using their rest
 * articulation.
 */
function anglesOf(
  bones: readonly AutoMovieHumanoidBone[],
  joints: readonly IAutoMovieJointPose[],
): IKnot["angles"] {
  return bones.map(
    (bone: AutoMovieHumanoidBone): readonly [number, number, number] => {
      const angle: IAutoMovieJointPose | undefined = joints.find(
        (joint: IAutoMovieJointPose): boolean => joint.bone === bone,
      );
      return [angle?.flexion ?? 0, angle?.abduction ?? 0, angle?.twist ?? 0];
    },
  );
}
