import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieMotionHumanChannel,
  IAutoMovieAffordance,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IWardrobePropParams } from "../apparel/hands/IWardrobePropParams";
import { mapPreparedHumanPlan } from "../action-preparation/mapPreparedHumanPlan";
import { readPreparedHumanPlan } from "../action-preparation/readPreparedHumanPlan";
import { WARDROBE_GRIP_MISS } from "../apparel/hands/WARDROBE_GRIP_MISS";
import { prepareWardrobeBone } from "../apparel/hands/prepareWardrobeBone";
import { prepareWardrobeGrip } from "../apparel/hands/prepareWardrobeGrip";
import { prepareWardrobeGripRoll } from "../apparel/hands/prepareWardrobeGripRoll";
import { prepareWardrobeHandPath } from "../apparel/hands/prepareWardrobeHandPath";
import { readWardrobeAffordance } from "../apparel/hands/readWardrobeAffordance";
import { wardrobeAffordanceFrame } from "../apparel/hands/wardrobeAffordanceFrame";
import { wardrobeContact } from "../apparel/hands/wardrobeContact";
import { wardrobeOpeningMidpoint } from "../apparel/hands/wardrobeOpeningMidpoint";
import { wardrobeFinding } from "../apparel/hands/wardrobeFinding";
import { HUMAN_ARM_CLEARANCE_DIGITS } from "../arm-clearance/HUMAN_ARM_CLEARANCE_DIGITS";
import { readHumanArmObstacleBones } from "../arm-clearance/obstacles/readHumanArmObstacleBones";
import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { prepareHumanArmTargetFromWrist } from "../arm-placement/prepareHumanArmTargetFromWrist";
import { trajectoryArmGoal } from "../arm-placement/trajectoryArmGoal";
import type { ITrajectoryArmGoalProps } from "../arm-targeting/ITrajectoryArmGoalProps";
import { readHumanArmFrameGrid } from "../arm-trajectory/readHumanArmFrameGrid";
import { HUMAN_ARM_TRAJECTORY_DEPTH } from "../body-kinematics/HUMAN_ARM_TRAJECTORY_DEPTH";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareArm as autoMovieMotionHumanAuditTanglePrepareArm } from "../collider-audit/auto-movie-motion-human-audit-tangle/prepareArm";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { prepareCloseHumanGrip } from "../grasp-target/prepareCloseHumanGrip";
import { prepareHumanHandFingers } from "../hand-kinematics/prepareHumanHandFingers";
import { prepareFrameRead } from "../hand-placement/human-hand/prepareFrameRead";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { preparePoint as humanHandPreparePoint } from "../hand-placement/human-hand/preparePoint";
import {
  preparePlaceHumanHandSurface,
} from "../hand-placement/preparePlaceHumanHandSurface";
import { preparePickUpPostureShoulder } from "../prop-handling/preparePickUpPostureShoulder";
import type { IWardrobeFootClock } from "./IWardrobeFootClock";
import type { IWardrobeFootKeyPose } from "./IWardrobeFootKeyPose";
import type { IWardrobeFootMaterialWitness } from "./IWardrobeFootMaterialWitness";
import type { IWardrobeFootPassage } from "./IWardrobeFootPassage";
import type { IWardrobeFootPassageSetup } from "./IWardrobeFootPassageSetup";
import type { IShell } from "./wardrobe-foot-passage/IShell";
import type { IWardrobeFootPreparation } from "./IWardrobeFootPreparation";
import type { IWardrobeFootPresentation } from "./IWardrobeFootPresentation";
import type { IWardrobeFootprint } from "./IWardrobeFootprint";
import { WARDROBE_FOOT_AIR } from "./WARDROBE_FOOT_AIR";
import { WARDROBE_FOOT_PHASES } from "./WARDROBE_FOOT_PHASES";
import type { IRestingArm } from "./prepare-wardrobe-foot/IRestingArm";
import type { IWardrobeFootFreeKey } from "./prepare-wardrobe-foot/IWardrobeFootFreeKey";
import type { IWardrobeFootTurn } from "./prepare-wardrobe-foot/IWardrobeFootTurn";
import { event } from "./prepare-wardrobe-foot/event";
import { materialRefusal } from "./prepare-wardrobe-foot/materialRefusal";
import type { IWardrobeFootFittedKey } from "./prepare-wardrobe-foot/IWardrobeFootFittedKey";
import { nearer } from "./prepare-wardrobe-foot/nearer";
import { placeFootwearBase } from "./prepare-wardrobe-foot/placeFootwearBase";
import { prepareGripFrame } from "./prepare-wardrobe-foot/prepareGripFrame";
import { prepareTurnWrist } from "./prepare-wardrobe-foot/prepareTurnWrist";
import { prepareVia } from "./prepare-wardrobe-foot/prepareVia";
import { pullTurn } from "./prepare-wardrobe-foot/pullTurn";
import { prepareFootwearTime } from "./prepareFootwearTime";
import { prepareWardrobeFootArmRoom } from "./prepareWardrobeFootArmRoom";
import { prepareWardrobeFootBend } from "./prepareWardrobeFootBend";
import { prepareWardrobeFootCrossing } from "./prepareWardrobeFootCrossing";
import { prepareWardrobeFootFront } from "./prepareWardrobeFootFront";
import {
  prepareWardrobeFootHandEnvelope,
} from "./prepareWardrobeFootHandEnvelope";
import { prepareWardrobeFootHeldArm } from "./prepareWardrobeFootHeldArm";
import { prepareWardrobeFootPinchRoll } from "./prepareWardrobeFootPinchRoll";
import { prepareWardrobeFootPinchSector } from "./prepareWardrobeFootPinchSector";
import { prepareWardrobeFootPlacedBend } from "./prepareWardrobeFootPlacedBend";
import { prepareWardrobeFootPullRoll } from "./prepareWardrobeFootPullRoll";
import { prepareWardrobeFootSeat } from "./prepareWardrobeFootSeat";
import { retainWardrobeFootGrip } from "./retainWardrobeFootGrip";
import { splitWardrobeFootSpans } from "./splitWardrobeFootSpans";
import { wardrobeFootMaterial } from "./wardrobeFootMaterial";
import { wardrobeFootPassage } from "./wardrobeFootPassage";
import { wardrobeFootPresentations } from "./wardrobeFootPresentations";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { recordHumanRefusal } from "../human-refusal-diagnostics/recordHumanRefusal";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare the shoe pose and grip keys before admitting their continuous path. */
export function prepareWardrobeFoot(
  context: IAutoMovieMotionHumanActionContext<IWardrobePropParams>,
  side: AutoMovieHumanSide,
  hand: AutoMovieHumanSide,
  remove: boolean,
  clock?: IWardrobeFootClock,
): IAutoMovieResult<IWardrobeFootPreparation, IAutoMovieMotionError, null> {
  const { body, entry, params }: typeof context = context;
  const opposite: AutoMovieHumanoidBone =
    side === "left" ? "rightFoot" : "leftFoot";
  if (
    context.carrier !== undefined ||
    entry.base.kind !== "seated" ||
    entry.base.seat === undefined ||
    entry.base.seat.astride === true ||
    !entry.supports.some(
      (contact: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        contact.kind === "seat",
    ) ||
    !entry.supports.some(
      (contact: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        contact.part === opposite && contact.kind === "plant",
    )
  )
    return refuseHumanMotion(wardrobeFinding(
      "base",
      entry.base.kind,
      "footwear exchange needs a stationary chair and an opposite foot plant",
    ));
  if (remove && entry.holds[hand] !== undefined)
    return refuseHumanMotion(wardrobeFinding(
      "hand",
      hand,
      "clear the hand that removes the footwear",
    ));
  // Fix a presentation using the actual supports and grip keys, then admit
  // its motion over time. OMPL PathSimplifier::reduceVertices likewise asks
  // checkMotion before accepting a path between selected states
  // (src/ompl/geometric/src/PathSimplifier.cpp, 8aac764d, BSD-3-Clause).
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, params.prop);
  if (!binding.success) return binding;
  const reader: typeof binding.value = binding.value;
  const apertureSite = readWardrobeAffordance(
    reader.prop,
    "opening",
    "aperture",
  );
  if (!apertureSite.success) return apertureSite;
  const opening = apertureSite.value;
  const wearSite = readWardrobeAffordance(
    reader.prop,
    "wear",
    "socket",
  );
  if (!wearSite.success) return wearSite;
  const wear = wearSite.value;
  const midpoint = wardrobeOpeningMidpoint(opening);
  if (!midpoint.success) return midpoint;
  const middle = midpoint.value.position;
  if (middle.y <= wear.frame.translation.y)
    return refuseHumanMotion(wardrobeFinding(
      "opening",
      opening.id,
      "the heel seat must lie below the actual opening",
    ));
  const aperture = {
    left: middle.x - opening.width! / 2 + WARDROBE_FOOT_AIR / 4,
    right: middle.x + opening.width! / 2 - WARDROBE_FOOT_AIR / 4,
    rear: middle.z - opening.height! / 2 + WARDROBE_FOOT_AIR / 2,
    front: middle.z + opening.height! / 2 - WARDROBE_FOOT_AIR / 2,
  };
  const pullSite = readWardrobeAffordance(
    reader.prop,
    "hold",
    "handle",
  );
  if (!pullSite.success) return pullSite;
  const pull = pullSite.value;
  const custody: ReturnType<typeof readMotionHumanHeld> | undefined =
    remove ? undefined : readMotionHumanHeld(context, hand, params.prop);
  if (custody?.success === false) return custody;
  const picked: IAutoMovieMotionHumanHeld.IHeld | undefined = custody?.value;
  // The rear pull stays in the shell's clearance geometry. A round grip
  // permits turning at the selected site. Static entries without a recorded
  // hand attachment use the historical rear-pull default.
  const authoredGrip = picked?.site === undefined ? undefined : readWardrobeAffordance(reader.prop, picked.site, "handle");
  if (authoredGrip !== undefined && !authoredGrip.success) return authoredGrip;
  const heldSite: IAutoMovieAffordance | undefined =
    picked === undefined
      ? undefined
      : authoredGrip?.value ?? (entry.holdSites?.[hand] === undefined ? pull : undefined);
  const round: IAutoMovieAffordance | undefined =
    heldSite?.symmetry === "round" &&
    (picked?.axialRoll ??
      (picked?.grip ?? heldSite.grip ?? "power") === "power")
      ? heldSite
      : undefined;
  // A two-finger precision pinch on a thin wall keeps both pads on its faces
  // while permitting rotation about the wall normal (Salisbury 1982; Cutkosky
  // 1989; RAI `0c7b94c`, `src/KOMO/manipTools.cpp:ManipulationHelper::grasp_box`,
  // MIT). Material clearance still checks every hand, digit, arm, leg and shell
  // solid at every key and displayed frame.
  const pinch: IAutoMovieAffordance | undefined =
    heldSite !== undefined &&
    round === undefined &&
    (picked?.grip ?? heldSite.grip) === "precision"
      ? heldSite
      : undefined;
  const fixed: boolean =
    picked !== undefined && round === undefined && pinch === undefined;
  // Where the hand grips the footwear: putting on, where it holds it;
  // taking off, the heel counter's side it takes.
  const pickedParent: ReturnType<
    typeof AutoMovieEngineRigidTransform.prepareParent
  > | undefined =
    picked === undefined
      ? undefined
      : AutoMovieEngineRigidTransform.prepareParent(picked.frame);
  const gripSite: IAutoMovieVector3 = humanHandPrepareOffset(body, hand, "grip")()
    .point;
  const wristAt: ReturnType<typeof preparePlaceHumanHandSurface> =
    preparePlaceHumanHandSurface(gripSite);
  const frameOf: ReturnType<typeof prepareGripFrame> | undefined = remove
    ? prepareGripFrame(context, reader.prop, hand, gripSite)
    : undefined;
  const foot: AutoMovieHumanoidBone =
    side === "left" ? "leftFoot" : "rightFoot";
  const gripOf: ReturnType<typeof prepareWardrobeGrip> =
    prepareWardrobeGrip(body, hand);
  const footBone: ReturnType<typeof prepareWardrobeBone> =
    prepareWardrobeBone(body, foot);
  const limb: "leftArm" | "rightArm" =
    hand === "left" ? "leftArm" : "rightArm";
  const armGoal: ReturnType<typeof prepareHumanArmTargetFromWrist> =
    prepareHumanArmTargetFromWrist(gripSite);
  const prepareHeldBend: ReturnType<typeof prepareWardrobeFootPlacedBend> =
    prepareWardrobeFootPlacedBend(body, hand);
  const roll: ReturnType<typeof prepareWardrobeGripRoll> =
    prepareWardrobeGripRoll(body, hand);
  const rest: ReturnType<ReturnType<typeof prepareHumanArmAnglesAngles>> =
    prepareHumanArmAnglesAngles(hand)(entry.pose);
  const elbowBone: AutoMovieHumanoidBone = `${hand}LowerArm`;
  const handBone: "leftHand" | "rightHand" = `${hand}Hand`;
  const entryGrip = prepareFrameRead(body, hand, "grip", "relaxed");
  const entryBones: IAutoMovieResolvedBones = body.poseResolution
    .prepareBones([...entryGrip.requiredBones(), elbowBone])
    .map(entry.pose);
  // The grip and elbow on the displayed entry pose, read once.
  const resting: IRestingArm = {
    grip: {
      position: entryGrip.read(entryBones).point,
      rotation: entryBones[AutoMovieEngineBoneIndex[handBone]]!.worldRotation,
    },
    elbow: entryBones[AutoMovieEngineBoneIndex[elbowBone]]!.worldPosition,
  };
  const handEnvelope = prepareWardrobeFootHandEnvelope(body, hand, entry.pose);
  const heldEntryShoe: IAutoMovieRigidTransform | undefined =
    picked === undefined
      ? undefined
      : AutoMovieEngineRigidTransform.prepareCompose(resting.grip)(picked.frame);
  const entryShoe: IAutoMovieRigidTransform = heldEntryShoe ?? reader.frame(context.entry.time);
  const seat: ReturnType<typeof prepareWardrobeFootSeat> = prepareWardrobeFootSeat(context);
  if (!seat.success) return seat;
  const chair: IAutoMovieMotionHumanColliders.IExternal | undefined = seat.value;
  const clearExternal: readonly IAutoMovieMotionHumanColliders.IExternal[] | undefined =
    chair === undefined || chair.shapes.length === 0 ? undefined : [chair];
  const material: ReturnType<typeof wardrobeFootMaterial> = wardrobeFootMaterial(
    context, hand, side, reader.prop, entryShoe, chair,
  );
  const relaxedFingers: IAutoMovieMotionHumanPosture["joints"] | undefined =
    remove ? undefined : prepareHumanHandFingers(hand, "relaxed", 0)(1);
  const heldHeight: number | undefined =
    heldEntryShoe === undefined
      ? undefined
      : handEnvelope.height(heldEntryShoe);
  function atWrist(
    shoe: IAutoMovieRigidTransform,
  ): ReturnType<IShell["wrist"]> {
    if (pickedParent !== undefined) {
      const grip: ReturnType<typeof pickedParent> = pickedParent(shoe);
      return { success: true, value: { wrist: wristAt(grip.position, grip.rotation) } };
    }
    const grip: ReturnType<NonNullable<typeof frameOf>> = frameOf!(shoe);
    if (!grip.success) return grip;
    const { frame, site }: NonNullable<typeof grip.value> = grip.value;
    return { ...grip, value: { wrist: wristAt(frame.position, frame.rotation), heel: site } };
  }
  const removalPinchRoll: IShell["clearWrist"] = remove
    ? (() => {
        const rolls: Partial<
          Record<string, ReturnType<typeof prepareWardrobeFootPinchRoll>>
        > = {};
        for (const id of ["heelLeft", "heelRight"] as const) {
          const affordance: IAutoMovieAffordance | undefined =
            reader.prop.affordances?.find(
              (a: IAutoMovieAffordance): boolean =>
                a.id === id && a.kind === "handle" && a.grip === "precision",
            );
          if (affordance !== undefined)
            rolls[id] = prepareWardrobeFootPinchRoll(
              context,
              hand,
              affordance,
              handEnvelope,
            );
        }
        return Object.keys(rolls).length === 0
          ? undefined
          : (
              shoe: IAutoMovieRigidTransform,
              support: IAutoMovieMotionHumanPosture,
              wrist: IAutoMovieMotionHumanHand.IWrist,
              groundY: number,
              heel?: "heelLeft" | "heelRight",
            ): IAutoMovieMotionHumanHand.IWrist =>
              (heel === undefined ? undefined : rolls[heel]?.(shoe, support, wrist, groundY)) ?? wrist;
      })()
    : undefined;
  const setup: IWardrobeFootPassageSetup = wardrobeFootPassage(
    context,
    side,
    hand,
    remove,
    {
      opening,
      wear,
      pull,
      fingerHeight: (shoe, wrist, rolled): number => {
        if (heldHeight !== undefined && !rolled) return heldHeight;
        return handEnvelope.height(shoe, {
          position: wrist.point,
          rotation: wrist.rotation,
        });
      },
      wrist: atWrist,
      ...(round !== undefined
        ? { clearWrist: prepareWardrobeFootPullRoll(body, side, round) }
        : pinch !== undefined
          ? {
              clearWrist: prepareWardrobeFootPinchRoll(
                context,
                hand,
                pinch,
                handEnvelope,
              ),
            }
          : removalPinchRoll !== undefined
            ? { clearWrist: removalPinchRoll }
            : {}),
    },
    remove ? entry.posture : retainWardrobeFootGrip(entry.posture, entry.pose, hand),
    material,
  );
  const passage: IWardrobeFootPassageSetup["at"] = setup.at;
  // A worn foot determines the approach frame without asking the hand that
  // will take over.
  const wornOffset: IAutoMovieRigidTransform | undefined = remove
    ? AutoMovieEngineRigidTransform.prepareRelative(setup.entryFoot)(entryShoe)
    : undefined;
  // The held-arm admission runs before the swept admission on fixed, pinch,
  // and raised keys, and when a round pull refits its heel yaw.
  const heldArm = prepareWardrobeFootHeldArm(body, hand);
  const crossBodyBounds =
    hand === side ? undefined : prepareWardrobeFootCrossing(context, hand);
  const crossBodyFront =
    remove || crossBodyBounds === undefined
      ? undefined
      : prepareWardrobeFootFront(body);
  const crossBodyArmRoom =
    crossBodyFront === undefined
      ? undefined
      : prepareWardrobeFootArmRoom(body, hand);
  const resolve = prepareResolveHumanPosture(body);
  const readBones = preparePoseBones(body);
  const gripPoint = humanHandPreparePoint(body, hand, "grip");
  const depth = autoMovieMotionHumanAuditTanglePrepareArm(body, hand, {
    segments: [`${hand}UpperArm`, elbowBone, handBone],
    obstacles: readHumanArmObstacleBones(),
    allowance: HUMAN_ARM_TRAJECTORY_DEPTH,
  });
  type Declined = IAutoMovieResult.IFailure<null, IAutoMovieMotionError>;
  type Admitted<Value> = IAutoMovieResult.ISuccess<Value, IAutoMovieMotionError>;
  let nearest: Declined | undefined;
  let nearestKey: Declined | undefined;
  let openingRefusal: Declined | undefined;
  const terminal: { result?: Declined } = {};
  const presentations = wardrobeFootPresentations(side, hand);
  // Certify the admitted presentations in rank order until one holds, as the
  // Fallbacks container of MoveIt Task Constructor tries its children in
  // order until one yields a solution (core/src/container.cpp:Fallbacks,
  // moveit_task_constructor 8762fae, BSD-3-Clause). Floor presentations are
  // admitted in reach-reserve order and ranked two at a time; a raised
  // presentation follows only when none certifies, and the refusal is the
  // nearest measured miss among them all.
  const floor = reachable(presentations);
  if (terminal.result !== undefined) return terminal.result;
  for (let next: number = 0; next < floor.length; ) {
    const pair: {
      candidate: Admitted<IWardrobeFootPreparation>;
      presentation: IWardrobeFootPresentation;
    }[] = [];
    while (next < floor.length && pair.length < 2) {
      const { footing, presentation } = floor[next++]!;
      const candidate: Admitted<IWardrobeFootPreparation> | undefined = admitted(keepWarnings(footing.warnings, present(footing.value)), true);
      if (terminal.result !== undefined) return terminal.result;
      if (candidate !== undefined) pair.push({ candidate, presentation });
    }
    if (pair.length === 2 && ranks(pair[1]!.candidate.value, pair[0]!.candidate.value))
      pair.reverse();
    for (const { candidate, presentation } of pair) {
      let shown = certified(straightened(candidate, presentation));
      if (terminal.result !== undefined) return terminal.result;
      shown ??= certified(candidate);
      if (terminal.result !== undefined) return terminal.result;
      if (shown !== undefined) return shown;
    }
  }
  for (const lean of ["auto", "range"] as const) {
    const raised = presentations.map((presentation) => ({
      ...presentation,
      lean,
      raised: true,
    }));
    const candidates = reachable(raised);
    if (terminal.result !== undefined) return terminal.result;
    for (const { footing } of candidates) {
      if (!footing.value.raised) continue;
      const candidate: Admitted<IWardrobeFootPreparation> | undefined = admitted(keepWarnings(footing.warnings, present(footing.value)), true);
      if (terminal.result !== undefined) return terminal.result;
      const shown: Admitted<IWardrobeFootPreparation> | undefined = certified(candidate);
      if (terminal.result !== undefined) return terminal.result;
      if (shown !== undefined) return shown;
    }
  }
  return nearestKey ?? nearest ?? openingRefusal ?? refuseHumanMotion(wardrobeFinding("opening", params.prop, "no staged footwear passage was admitted"));

  // Whether one admitted presentation ranks before another: the smaller heel
  // yaw, or the shallower arm tangle when either has none.
  function ranks(
    a: IWardrobeFootPreparation,
    b: IWardrobeFootPreparation,
  ): boolean {
    return a.heelYaw !== undefined && b.heelYaw !== undefined
      ? Math.abs(a.heelYaw) < Math.abs(b.heelYaw)
      : a.depth < b.depth;
  }

  // The presentation again at its own heel yaw, when that turns the heel less.
  function straightened(
    candidate: Admitted<IWardrobeFootPreparation>,
    presentation: IWardrobeFootPresentation,
  ): Admitted<IWardrobeFootPreparation> | undefined {
    const heelYaw: number | undefined = candidate.value.heelYaw;
    if (
      heelYaw === undefined ||
      Math.abs(heelYaw) <= AutoMovieEngineRomTolerance
    )
      return undefined;
    const footing: Admitted<IWardrobeFootPassage> | undefined = admitted(probe(presentation, heelYaw));
    if (footing === undefined) return undefined;
    const corrected: Admitted<IWardrobeFootPreparation> | undefined = admitted(keepWarnings(footing.warnings, present(footing.value, true)));
    return corrected !== undefined && Math.abs(corrected.value.heelYaw ?? 0) < Math.abs(heelYaw)
      ? corrected
      : undefined;
  }

  // The candidate with its shown plan certified once, or none when it refuses.
  function certified(
    candidate: Admitted<IWardrobeFootPreparation> | undefined,
  ): Admitted<IWardrobeFootPreparation> | undefined {
    if (candidate === undefined) return undefined;
    try {
      const shown: Admitted<NonNullable<ReturnType<IWardrobeFootPreparation["certify"]>["value"]>> | undefined = admitted(keepWarnings(candidate.warnings, candidate.value.certify()), true);
      return shown === undefined ? undefined : {
        ...shown,
        value: { ...candidate.value, certify: () => ({ success: true, value: shown.value }) },
      };
    } catch (error: unknown) {
      if (!isHumanMotionAbort(error) || error.structural) throw error;
      const errors: IAutoMovieMotionError[] = [];
      recordHumanRefusal({ diagnostics: errors }, error);
      return admitted<never>(keepWarnings(candidate.warnings, { success: false, value: null, errors }), true);
    }
  }

  function reachable(options: readonly IWardrobeFootPresentation[]): {
    footing: Admitted<IWardrobeFootPassage>;
    presentation: IWardrobeFootPresentation;
  }[] {
    const candidates: ReturnType<typeof reachable> = [];
    for (const presentation of options) {
      const footing = admitted(probe(presentation));
      if (terminal.result !== undefined) return candidates;
      if (footing !== undefined) candidates.push({ footing, presentation });
    }
    return candidates.sort(
      (left, right) => right.footing.value.reachReserve - left.footing.value.reachReserve,
    );
  }

  function probe(presentation: IWardrobeFootPresentation, yaw?: number): IAutoMovieResult<IWardrobeFootPassage, IAutoMovieMotionError, null> {
    const fitted = passage(presentation, yaw);
    if (!fitted.success) return fitted;
    const footing = fitted.value;
    // Measure the fitted foot in the footwear's frame before any arm work.
    const room: IWardrobeFootprint = footing.footprint();
    if (
      room.min.x < aperture.left ||
      room.max.x > aperture.right ||
      room.min.z < aperture.rear ||
      room.max.z > aperture.front
    )
      return keepWarnings(fitted.warnings, refuseHumanMotion(wardrobeFinding(
        "opening",
        params.prop,
        "the footwear opening cannot clear the selected foot",
      )));
    return fitted;
  }

  function keepWarnings<T>(
    warnings: readonly IAutoMovieMotionError[] | undefined,
    result: IAutoMovieResult<T, IAutoMovieMotionError, null>,
  ): IAutoMovieResult<T, IAutoMovieMotionError, null> {
    return warnings === undefined || warnings.length === 0
      ? result
      : { ...result, warnings: [...warnings, ...(result.warnings ?? [])] };
  }

  function admitted<T>(result: IAutoMovieResult<T, IAutoMovieMotionError, null>, key: boolean = false): Admitted<T> | undefined {
    if (result.success) return result;
    if (result.errors.some((error) =>
      error.kind !== "reach" && !(error.kind === "affordance" && error.axis === "opening")
    )) {
      terminal.result = result;
      return undefined;
    }
    const error: ReturnType<typeof result.errors.find> = result.errors.find((finding) => finding.kind === "reach");
    if (error === undefined) {
      openingRefusal ??= result;
      return undefined;
    }
    if (key) {
      const previous: IAutoMovieMotionError | undefined = nearestKey?.errors.find((finding) => finding.kind === "reach");
      if (previous === undefined || nearer(error, previous)) nearestKey = result;
    } else {
      const previous: IAutoMovieMotionError | undefined = nearest?.errors.find((finding) => finding.kind === "reach");
      if (previous === undefined || nearer(error, previous)) nearest = result;
    }
    return undefined;
  }

  // The donning or removal on one presentation of the foot.
  function present(
    passage: IWardrobeFootPassage,
    corrected: boolean = false,
  ): IAutoMovieResult<IWardrobeFootPreparation, IAutoMovieMotionError, null> {
    const crossingBounds = crossBodyBounds ??
      (passage.raised ? prepareWardrobeFootCrossing(context, hand) : undefined);
    const bodyFront = crossBodyFront ??
      (passage.raised ? prepareWardrobeFootFront(body) : undefined);
    const armRoom = crossBodyArmRoom ??
      (passage.raised ? prepareWardrobeFootArmRoom(body, hand) : undefined);
    const checkMaterial: ReturnType<typeof wardrobeFootMaterial> | undefined =
      round === undefined || passage.raised ? material : undefined;
    const natural: IAutoMovieMotionHumanActionPlan = passage.plan;
    const raised: number = event(natural, "footRaised");
    const lowering: number = event(natural, "footLowering");
    const wait: number = lowering - raised;
    const grip: number = raised + wait * WARDROBE_FOOT_PHASES.grip;
    const suggested: IWardrobeFootClock = {
      opening: raised + wait * WARDROBE_FOOT_PHASES.pass,
      clear: raised + wait * WARDROBE_FOOT_PHASES.finish,
      end: natural.end,
    };
    const write: (time: number) => number =
      clock === undefined
        ? (time: number): number => time
        : prepareFootwearTime(suggested, clock);
    const base: IAutoMovieMotionHumanActionPlan =
      clock === undefined
        ? natural
        : placeFootwearBase(
            natural,
            clock.end,
            write,
            prepareFootwearTime(clock, suggested),
          );
    const holdStart: number = write(raised);
    const lowerTime: number = write(lowering);
    const gripTime: number = write(grip);
    const passTime: number = clock?.opening ?? suggested.opening;
    const finish: number = clock?.clear ?? suggested.clear;
    const recoveryProgress: ReturnType<typeof AutoMovieEngineMotionSampling.prepareMinimumJerk>["share"] =
      AutoMovieEngineMotionSampling.prepareMinimumJerk().share;
    const transition: number = write(passage.transition);
    // Before seating, the carried shoe can turn with the hand while staying
    // attached. The seating attitude is exact while the foot uses the opening.
    const firstLocked: number = passage.raised && !remove ? passTime : gripTime;
    const lastLocked: number = passage.raised && remove ? passTime : finish;
    const atWork: IAutoMovieMotionHumanPosture = passage.worn;
    const seated: IAutoMovieRigidTransform = passage.placed;
    // The hand where the entry shows it, clear of the body: the seat holds the
    // body still, so the upright trunk at the action's start and end shows it
    // there again. A grip read on the leaned trunk at the entry's arm angles
    // lies where that arm sinks into the hips (`resting`).
    const worn: IAutoMovieRigidTransform =
      wornOffset === undefined
        ? seated
        : AutoMovieEngineRigidTransform.prepareCompose(footBone(atWork))(
            wornOffset,
          );
    if (
      remove &&
      (AutoMovieEngineVector3.distance(worn.position, seated.position) >
        WARDROBE_GRIP_MISS ||
        AutoMovieEngineQuaternion.angle(worn.rotation, seated.rotation) >
          Math.PI / 12)
    )
      return refuseHumanMotion(wardrobeFinding(
        "opening",
        params.prop,
        "the named prop is not fitted to the selected foot",
      ), context.offset + passTime, worn.position);
    const gripped = frameOf?.(worn);
    if (gripped !== undefined && !gripped.success) return gripped;
    const removal = gripped?.value;
    const removalGrip: IAutoMovieRigidTransform | undefined = removal?.frame;
    const releasedGrip =
      remove && removal !== undefined && removal.grip === "precision"
        ? readWardrobeAffordance(reader.prop, removal.site, "handle")
        : undefined;
    if (releasedGrip !== undefined && !releasedGrip.success) return releasedGrip;
    const removalPinch = releasedGrip?.value;
    const fixedAttachment: boolean =
      fixed || (passage.raised && remove && removalPinch === undefined);
    const fixedFrame: Pick<IAutoMovieHumanLimbGoal, "freedom"> | undefined =
      fixedAttachment ? { freedom: { type: "fixed" } } : undefined;
    function fixedAt(
      time: number,
    ): Pick<IAutoMovieHumanLimbGoal, "freedom"> | undefined {
      return firstLocked <= time && time <= lastLocked ? fixedFrame : undefined;
    }
    const closed =
      (passage.raised || removalPinch !== undefined) && removal !== undefined
        ? prepareCloseHumanGrip(body, hand, removal.grip)(
            passage.rolledWrist ??
              wristAt(removal.frame.position, removal.frame.rotation),
            (reader.prop.shapes ?? []).map((shape) => ({ shape, frame: worn })),
            Object.fromEntries(
              Object.entries(entry.posture.joints).filter(
                ([bone]) =>
                  bone.startsWith(hand) && HUMAN_ARM_CLEARANCE_DIGITS.test(bone),
              ),
            ),
          ).joints
        : undefined;
    const digitRows = Object.entries(closed ?? {}).map(
      ([bone, [flexion, abduction, twist]]) => ({
        bone: bone as AutoMovieHumanoidBone,
        flexion,
        abduction,
        twist,
      }),
    );
    const digitBones = new Set(digitRows.map(({ bone }) => bone));
    function gripping(pose: IAutoMoviePose): IAutoMoviePose {
      return closed === undefined
        ? pose
        : {
            ...pose,
            joints: [
              ...pose.joints.filter(({ bone }) => !digitBones.has(bone)),
              ...digitRows,
            ],
          };
    }
    // The seated key reads its elbow on the worn posture.
    const bendWhenWorn: ReturnType<typeof prepareHeldBend> =
      prepareHeldBend(atWork);
    function armGrip(
      posture: IAutoMovieMotionHumanPosture,
      wrist: IAutoMovieMotionHumanHand.IWrist,
      bend: IAutoMovieVector3,
      pullContact?: Pick<IAutoMovieHumanLimbGoal, "contact" | "freedom">,
    ): IAutoMovieMotionHumanPosture {
      return {
        ...posture,
        limbs: {
          ...posture.limbs,
          [limb]: {
            ...armGoal(wrist, bend),
            ...(clearExternal === undefined ? {} : { clearExternal }),
            ...pullContact,
          },
        },
      };
    }
    const offset: IAutoMovieRigidTransform = picked?.frame ??
      (fixedAttachment
        ? AutoMovieEngineRigidTransform.prepareRelative(removalGrip!)(worn)
        : (() => {
        const wrist: IAutoMovieMotionHumanHand.IWrist = wristAt(
          removalGrip!.position,
          removalGrip!.rotation,
        );
        return AutoMovieEngineRigidTransform.prepareRelative(
          gripOf(armGrip(atWork, wrist, bendWhenWorn(wrist))),
        )(worn);
        })());
    const rolledWrist: IAutoMovieMotionHumanHand.IWrist | undefined =
      passage.rolledWrist;
    const rolledOffset: IAutoMovieRigidTransform | undefined =
      rolledWrist === undefined
        ? undefined
        : AutoMovieEngineRigidTransform.prepareRelative({
            position: AutoMovieEngineVector3.add(
              rolledWrist.point,
              AutoMovieEngineQuaternion.rotateVector(
                rolledWrist.rotation,
                gripSite,
              ),
            ),
            rotation: rolledWrist.rotation,
          })(seated);
    const pivotSite: IAutoMovieAffordance | undefined =
      round ?? pinch ?? removalPinch;
    const precisePull = pivotSite !== undefined && round === undefined;
    function clearsFloor(bones: IAutoMovieResolvedBones): boolean {
      const wrist = bones[AutoMovieEngineBoneIndex[handBone]]!;
      return wrist.worldPosition.y + handEnvelope.lowest(wrist.worldRotation) >=
        passage.groundY + AutoMovieEngineFilmTolerance.RIGID;
    }
    const pivotAxisLocal: IAutoMovieVector3 =
      round !== undefined ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
    const pullContact = (() => {
      if (pivotSite === undefined) return undefined;
      const inGrip: IAutoMovieRigidTransform =
        AutoMovieEngineRigidTransform.prepareCompose(rolledOffset ?? offset)(
          wardrobeAffordanceFrame(pivotSite),
        );
      return {
        contact: AutoMovieEngineVector3.add(gripSite, inGrip.position),
        axis: AutoMovieEngineQuaternion.rotateVector(inGrip.rotation, pivotAxisLocal),
      };
    })();
    function pullAt(time: number): Pick<IAutoMovieHumanLimbGoal, "contact" | "freedom"> | undefined {
      if (pullContact === undefined || time < firstLocked || lastLocked < time)
        return undefined;
      const { contact, axis } = pullContact;
      return {
        contact,
        freedom: precisePull ? { type: "fixed" } : { type: "cylinder", axis },
      };
    }
    const fit: ReturnType<typeof AutoMovieEngineRigidTransform.prepareParent> =
      rolledOffset === undefined && pickedParent !== undefined
        ? pickedParent
        : AutoMovieEngineRigidTransform.prepareParent(rolledOffset ?? offset);
    // Putting on, the hand sets the footwear down beside the foot, slides it
    // in under the hovering foot and holds it while the toes and then the
    // heel go in; taking off, it takes the heel counter's side while the heel
    // and then the toes come out, and slides the footwear out beside the
    // foot.
    const beside: IAutoMovieRigidTransform = fit(passage.beside);
    const removalTarget: IAutoMovieRigidTransform | undefined =
      removalGrip === undefined
        ? undefined
        : rolledOffset === undefined
          ? removalGrip
          : fit(worn);
    const taking: IAutoMovieRigidTransform = removalTarget ?? beside;
    const crossing: IAutoMovieRigidTransform = removalTarget ?? fit(seated);
    const terminal: IAutoMovieRigidTransform = remove ? beside : crossing;
    const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      seated.rotation,
      { x: 0, y: 0, z: 1 },
    );
    const bodyHeading: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      humanPostureHeading({ yaw: entry.posture.yaw, pitch: 0, roll: 0 }),
      { x: 0, y: 0, z: 1 },
    );
    const approach = prepareWardrobeHandPath(resting.grip, taking);
    const pass = prepareWardrobeHandPath(taking, crossing);
    const finishGrip = prepareWardrobeHandPath(crossing, terminal);
    const returnGrip = prepareWardrobeHandPath(terminal, resting.grip);
    // The body and its arm goal share a support pose during admission.
    let supports: Map<number, IAutoMovieMotionHumanPosture> | undefined =
      new Map();
    const approachLift =
      crossingBounds === undefined
        ? undefined
        : lifted(
            approach(holdStart / gripTime),
            resting.grip.rotation,
            holdStart,
          );
    const raisedRecovery =
      crossingBounds === undefined
        ? undefined
        : lifted(
            returnGrip((lowerTime - finish) / (base.end - finish)),
            terminal.rotation,
            lowerTime,
          );
    const clearedRecovery =
      crossBodyFront === undefined || raisedRecovery === undefined
        ? raisedRecovery
        : clearPlane(raisedRecovery, finish, lowerTime, bodyHeading);
    const recoveryLift =
      corrected && clearedRecovery !== undefined
        ? nearestRecovery(clearedRecovery)
        : clearedRecovery;
    const arrival =
      crossBodyFront === undefined || approachLift === undefined
        ? undefined
        : approachWaypoint(approachLift);
    const withdrawal =
      remove || recoveryLift === undefined
        ? undefined
        : prepareWithdrawal(terminal, recoveryLift);
    const riseBeforeGrip =
      approachLift === undefined
        ? (t: number): IAutoMovieRigidTransform => approach(t / gripTime)
        : prepareVia(resting.grip, approachLift, taking, 0, holdStart, gripTime);
    const arrive =
      arrival === undefined || approachLift === undefined
        ? undefined
        : prepareVia(
            approachLift,
            arrival.grip,
            taking,
            holdStart,
            arrival.time,
            gripTime,
          );
    const reach =
      arrive === undefined
        ? riseBeforeGrip
        : (t: number): IAutoMovieRigidTransform =>
            t < holdStart ? riseBeforeGrip(t) : arrive(t);
    const rejoin =
      recoveryLift === undefined
        ? (t: number): IAutoMovieRigidTransform =>
            returnGrip((t - finish) / (base.end - finish))
        : prepareVia(
            withdrawal?.grip ?? terminal,
            recoveryLift,
            resting.grip,
            withdrawal?.time ?? finish,
            lowerTime,
            base.end,
          );
    const releaseLift =
      withdrawal === undefined
        ? undefined
        : prepareWardrobeHandPath(terminal, withdrawal.grip);
    const retract =
      withdrawal === undefined
        ? rejoin
        : (t: number): IAutoMovieRigidTransform =>
            t < withdrawal.time
              ? releaseLift!((t - finish) / (withdrawal.time - finish))
              : rejoin(t);
    const heldGrip: IAutoMovieRigidTransform = (remove ? pass : finishGrip)(0);
    const heldWrist: IAutoMovieMotionHumanHand.IWrist = wristAt(
      heldGrip.position,
      heldGrip.rotation,
    );
    // Each leg of the hand's route holds from its start to the next one's.
    function target(t: number): IAutoMovieRigidTransform {
      if (t < gripTime) return reach(t);
      if (t < passTime)
        return remove ? heldGrip : pass((t - gripTime) / (passTime - gripTime));
      if (t < finish)
        return remove
          ? finishGrip((t - passTime) / (finish - passTime))
          : heldGrip;
      return retract(t);
    }
    function lifted(
      grip: IAutoMovieRigidTransform,
      rotation: IAutoMovieRigidTransform["rotation"],
      t: number,
      outboard: boolean = true,
    ): IAutoMovieRigidTransform {
      const wrist: IAutoMovieMotionHumanHand.IWrist = wristAt(
        grip.position,
        rotation,
      );
      // Move outboard of the trunk before crossing over the supporting leg.
      // The envelopes use the hand's preserved transport turn.
      const clearance = crossingBounds!(support(t));
      const room: number = Math.max(
        body.measure.forearmRadius,
        -handEnvelope.lowest(rotation),
      );
      const rise: number = Math.max(0, clearance.top + room - wrist.point.y);
      const upright: IAutoMovieVector3 = {
        ...grip.position,
        y: grip.position.y + rise,
      };
      const placed: IAutoMovieRigidTransform = !outboard
        ? { position: upright, rotation }
        : (() => {
            const outwardRoom: number = Math.max(
              body.measure.forearmRadius,
              -handEnvelope.lowest(rotation, clearance.axis),
            );
            const outward: number = Math.max(
              0,
              clearance.outside +
                outwardRoom -
                AutoMovieEngineVector3.dot(wrist.point, clearance.axis),
            );
            return {
              position: AutoMovieEngineVector3.addScaled(
                upright,
                clearance.axis,
                outward,
              ),
              rotation,
            };
          })();
      // Keep lifted via waypoints inside the arm's reach from the posed
      // shoulder so a raised recovery never asks for an unreachable wrist.
      const shoulder: IAutoMovieVector3 = preparePickUpPostureShoulder(
        context,
        hand,
      )(support(t));
      const placedWrist: IAutoMovieVector3 = wristAt(
        placed.position,
        placed.rotation,
      ).point;
      const fromShoulder: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        placedWrist,
        shoulder,
      );
      const distance: number = AutoMovieEngineVector3.length(fromShoulder);
      const maxReach: number =
        0.95 * (body.measure.upperArm + body.measure.forearm);
      if (distance > maxReach) {
        const clampedWrist: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
          shoulder,
          fromShoulder,
          maxReach / distance,
        );
        return {
          position: AutoMovieEngineVector3.add(
            clampedWrist,
            AutoMovieEngineQuaternion.rotateVector(placed.rotation, gripSite),
          ),
          rotation: placed.rotation,
        };
      }
      return placed;
    }
    function prepareWithdrawal(
      from: IAutoMovieRigidTransform,
      across: IAutoMovieRigidTransform,
    ): IWardrobeFootFreeKey | undefined {
      const lift = lifted(from, from.rotation, finish, false);
      const outward = crossingBounds!(support(finish)).axis;
      const farSide = hand === side
        ? outward
        : AutoMovieEngineVector3.scale(outward, -1);
      // Raise the free hand on the working foot's side. Move it ahead of
      // the chest before crossing the body so the forearm need not fold back.
      const free: IAutoMovieRigidTransform = {
        ...lift,
        rotation: resting.grip.rotation,
      };
      const outside = bind(clearPlane(free, finish, lowerTime, farSide));
      if (!corrected && outside !== undefined && outside.room >= 0) return outside;
      const exit = bind(
        corrected ? clearPlane(free, finish, lowerTime, bodyHeading) : lift,
      );
      return outside !== undefined && outside.room > (exit?.room ?? -Infinity)
        ? outside
        : exit;

      function bind(
        grip: IAutoMovieRigidTransform,
      ): IWardrobeFootFreeKey | undefined {
        const leave: number = AutoMovieEngineVector3.distance(
          from.position,
          grip.position,
        );
        const rejoin: number = AutoMovieEngineVector3.distance(
          grip.position,
          across.position,
        );
        if (leave === 0 || rejoin === 0) return undefined;
        const time: number =
          finish + ((lowerTime - finish) * leave) / (leave + rejoin);
        const wrist = wristAt(grip.position, grip.rotation);
        return {
          time,
          grip,
          ...freeElbow(support(time), wrist, farSide),
        };
      }
    }
    function approachWaypoint(
      from: IAutoMovieRigidTransform,
    ): { time: number; grip: IAutoMovieRigidTransform } | undefined {
      const raised = lifted(taking, taking.rotation, gripTime, false);
      const grip = clearPlane(raised, holdStart, gripTime, bodyHeading);
      const enter = AutoMovieEngineVector3.distance(
        from.position,
        grip.position,
      );
      const leave = AutoMovieEngineVector3.distance(
        grip.position,
        taking.position,
      );
      if (enter === 0 || leave === 0) return undefined;
      return {
        time: holdStart + ((gripTime - holdStart) * enter) / (enter + leave),
        grip,
      };
    }
    function clearPlane(
      grip: IAutoMovieRigidTransform,
      start: number,
      end: number,
      axis: IAutoMovieVector3,
    ): IAutoMovieRigidTransform {
      const wrist = wristAt(grip.position, grip.rotation);
      const plane: number = Math.max(
        bodyFront!(support(start), axis),
        bodyFront!(support(end), axis),
      );
      const room: number = Math.max(
        body.measure.forearmRadius,
        -handEnvelope.lowest(grip.rotation, axis),
      );
      const advance: number = Math.max(
        0,
        plane + room - AutoMovieEngineVector3.dot(wrist.point, axis),
      );
      return {
        position: AutoMovieEngineVector3.addScaled(grip.position, axis, advance),
        rotation: grip.rotation,
      };
    }
    function nearestRecovery(grip: IAutoMovieRigidTransform): IAutoMovieRigidTransform {
      const at = support(lowerTime);
      const shoulder = preparePickUpPostureShoulder(context, hand)(at);
      const wrist = wristAt(grip.position, grip.rotation);
      const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
      const lateral = AutoMovieEngineVector3.cross(up, bodyHeading);
      const direction = crossingBounds!(at).axis;
      const away = AutoMovieEngineVector3.dot(lateral, direction) >= 0
        ? lateral
        : AutoMovieEngineVector3.scale(lateral, -1);
      // The closest wrist in the three clearance half-spaces is the
      // shoulder projected on their orthogonal axes.
      const difference = AutoMovieEngineVector3.subtract(wrist.point, shoulder);
      let near: IAutoMovieVector3 = shoulder;
      for (const axis of [up, bodyHeading, away])
        near = AutoMovieEngineVector3.addScaled(
          near,
          axis,
          Math.max(0, AutoMovieEngineVector3.dot(difference, axis)),
        );
      return {
        position: AutoMovieEngineVector3.add(
          near,
          AutoMovieEngineQuaternion.rotateVector(grip.rotation, gripSite),
        ),
        rotation: grip.rotation,
      };
    }
    function freeElbow(
      at: IAutoMovieMotionHumanPosture,
      wrist: IAutoMovieMotionHumanHand.IWrist,
      away: IAutoMovieVector3,
    ): Omit<IWardrobeFootFreeKey, "time" | "grip"> {
      const point = AutoMovieEngineVector3.add(
        wrist.point,
        AutoMovieEngineQuaternion.rotateVector(wrist.rotation, gripSite),
      );
      const outward = place(
        AutoMovieEngineVector3.addScaled(
          wrist.point,
          away,
          body.measure.upperArm,
        ),
      );
      if (outward.room >= 0) return outward;
      const natural = place(prepareHeldBend(at)(wrist));
      return outward.room > natural.room ? outward : natural;

      function place(
        bend: IAutoMovieVector3,
      ): Omit<IWardrobeFootFreeKey, "time" | "grip"> {
        const aimed = armGrip(at, wrist, bend);
        const pose = resolve(aimed).pose;
        const bones = readBones(pose);
        const miss = AutoMovieEngineVector3.distance(gripPoint(bones), point);
        return {
          bend,
          aimed,
          pose,
          bones,
          room: miss <= WARDROBE_GRIP_MISS ? armRoom!(bones) : -Infinity,
        };
      }
    }
    function support(t: number): IAutoMovieMotionHumanPosture {
      const known: IAutoMovieMotionHumanPosture | undefined = supports?.get(t);
      if (known !== undefined) return known;
      const at: IAutoMovieMotionHumanPosture = base.posture(t);
      if (relaxedFingers !== undefined && t > finish) {
        const progress = recoveryProgress((t - finish) / (base.end - finish));
        const joints = { ...at.joints };
        for (const bone of Object.keys(relaxedFingers) as AutoMovieHumanoidBone[]) {
          const relaxed = relaxedFingers[bone]!;
          const entered = joints[bone] ?? relaxed;
          joints[bone] = [
            entered[0] + (relaxed[0] - entered[0]) * progress,
            entered[1] + (relaxed[1] - entered[1]) * progress,
            entered[2] + (relaxed[2] - entered[2]) * progress,
          ];
        }
        const releasing = { ...at, joints };
        supports?.set(t, releasing);
        return releasing;
      }
      supports?.set(t, at);
      return at;
    }
    function wristFor(
      grip: IAutoMovieRigidTransform,
    ): IAutoMovieMotionHumanHand.IWrist {
      return grip === heldGrip
        ? { point: { ...heldWrist.point }, rotation: { ...heldWrist.rotation } }
        : wristAt(grip.position, grip.rotation);
    }
    const keys: readonly number[] = [
      ...new Set(
        approachLift === undefined
          ? [gripTime, passTime, transition, finish]
          : [
              holdStart,
              ...(arrival === undefined ? [] : [arrival.time]),
              gripTime,
              passTime,
              transition,
              finish,
              ...(withdrawal === undefined ? [] : [withdrawal.time]),
              lowerTime,
            ],
      ),
    ].sort((left, right) => left - right);
    const seatedTime: number = remove ? gripTime : finish;
    const slideStart: number = remove ? passTime : gripTime;
    const slideEnd: number = remove ? finish : passTime;
    const hovered = passage.hovered;
    const heldGuide: IAutoMovieVector3 | undefined =
      rolledOffset === undefined
        ? undefined
        : AutoMovieEngineVector3.scale(forward, -body.measure.upperArm);
    const fitHeld: ReturnType<typeof prepareWardrobeFootHeldArm> | undefined =
      corrected ||
      passage.raised ||
      fixedAttachment ||
      pinch !== undefined ||
      removalPinch !== undefined
        ? heldArm
        : undefined;
    const donningSlide: ReturnType<typeof prepareWardrobeHandPath> | undefined =
      remove ? undefined : prepareWardrobeHandPath(passage.beside, seated);
    const removalSlide: ReturnType<typeof prepareWardrobeHandPath> | undefined =
      remove ? prepareWardrobeHandPath(worn, passage.beside) : undefined;
    function shoeAt(time: number): IAutoMovieRigidTransform {
      if (remove) {
        if (time <= passTime) return worn;
        if (time >= finish) return passage.beside;
        return removalSlide!((time - passTime) / (finish - passTime));
      }
      if (time <= gripTime) return passage.beside;
      if (time >= passTime) return seated;
      return donningSlide!((time - gripTime) / (passTime - gripTime));
    }
    function heldRefusal(time: number, obstruction: string, point: IAutoMovieVector3): Declined {
      return refuseHumanMotion({
        kind: "reach",
        axis: "hand",
        value: undefined,
        feasible: null,
        reason: `the held shoe has no ${obstruction} ${hand} arm pose at ${time.toFixed(3)} s`,
        fix: "present the foot nearer the reaching arm",
      }, context.offset + time, point);
    }
    let previousHeld: IAutoMovieMotionHumanArmClearance.IArm | undefined;
    let holdSeed: IAutoMovieSwivelSeed | undefined;
    // The slide's keys read their elbow on the hovered posture, except where
    // the held guide places both of a removal's slide keys.
    const hoverBend: ReturnType<typeof prepareHeldBend> | undefined =
      hovered === undefined || (heldGuide !== undefined && remove)
        ? undefined
        : prepareHeldBend(hovered());
    const fittedKeys: IWardrobeFootFittedKey[] = [];
    for (const time of keys) {
      if (withdrawal !== undefined && time === withdrawal.time) {
        fittedKeys.push(withdrawal);
        continue;
      }
      const grip = target(time);
      const wrist = wristFor(grip);
      const at = support(time);
      if (
        time === arrival?.time ||
        (bodyFront !== undefined && time === lowerTime)
      ) {
        const away =
          time === lowerTime
            ? bodyHeading
            : AutoMovieEngineVector3.scale(crossingBounds!(at).axis, -1);
        fittedKeys.push({ time, grip, ...freeElbow(at, wrist, away) });
        continue;
      }
      // Keep the prepared held elbow as the toes and heel move past this grasp.
      const bend: IAutoMovieVector3 =
        heldGuide !== undefined && passTime <= time && time <= finish
          ? AutoMovieEngineVector3.add(wrist.point, heldGuide)
          : (time === seatedTime
              ? bendWhenWorn
              : hoverBend !== undefined &&
                  (time === slideStart || time === slideEnd)
                ? hoverBend
                : prepareHeldBend(at))(wrist);
      const heldContact = pullAt(time);
      let requested = wrist;
      let constraint: Pick<IAutoMovieHumanLimbGoal, "contact" | "freedom"> | undefined =
        heldContact ?? fixedAt(time);
      if (pullContact !== undefined && heldContact !== undefined && precisePull) {
        const sector = prepareWardrobeFootPinchSector(
          wrist, pullContact.contact, pullContact.axis, passage.groundY, handEnvelope,
        );
        if (sector === undefined) return heldRefusal(time, "floor-clear", grip.position);
        requested = sector.wrist;
        constraint = {
          contact: pullContact.contact,
          freedom: { type: "slab", normal: pullContact.axis, turn: sector.turn },
        };
      }
      const aimed = armGrip(at, requested, bend, constraint);
      if (fitHeld !== undefined && constraint !== undefined) {
        const held = fitHeld(
          gripping(resolve(aimed).pose),
          aimed.limbs[limb]!,
          previousHeld,
          checkMaterial === undefined
            ? undefined
            : (pose: IAutoMoviePose): boolean => {
                const bones: IAutoMovieResolvedBones = readBones(pose);
                const shoePose: IAutoMovieRigidTransform =
                  pullContact === undefined
                    ? attached(bones, offset)
                    : shoeAt(time);
                if (heldContact !== undefined && precisePull && !clearsFloor(bones))
                  return false;
                return checkMaterial(bones, shoePose, !remove || gripTime <= time) === undefined;
              },
        );
        // Exhaust this presentation before starting trajectory work, then try
        // the next presentation as in MoveIt Task Constructor's Fallbacks.
        if (held === undefined) return heldRefusal(time, "collision-free", grip.position);
        previousHeld = held.angles;
        if (time === firstLocked) holdSeed = held.seed;
        const turn = heldContact === undefined || pullContact === undefined
          ? undefined
          : pullTurn(wrist.rotation, held.wrist.rotation, pullContact.axis);
        const freedom = constraint.freedom;
        if (freedom?.type === "slab" && freedom.turn !== undefined) {
          const shift = pullTurn(requested.rotation, held.wrist.rotation, freedom.normal);
          constraint = {
            ...constraint,
            freedom: {
              ...freedom,
              turn: {
                from: Math.max(-180, Math.min(0, freedom.turn.from - shift)),
                to: Math.min(180, Math.max(0, freedom.turn.to - shift)),
              },
            },
          };
        }
        const raw = armGrip(at, held.wrist, held.elbow, constraint);
        fittedKeys.push({
          time,
          bend: held.elbow,
          grip,
          aimed: {
            ...raw,
            limbs: {
              ...raw.limbs,
              [limb]: { ...raw.limbs[limb]!, elbow: "placed" as const, seed: held.seed },
            },
          },
          pose: held.pose,
          bones: readBones(held.pose),
          ...(turn === undefined ? {} : { turn }),
        });
        continue;
      }
      fittedKeys.push({
        time,
        bend,
        grip,
        aimed,
      });
    }
    const turns: IWardrobeFootTurn[] = fittedKeys.flatMap((key) =>
      "turn" in key && key.turn !== undefined
        ? [{ time: key.time, turn: key.turn }]
        : [],
    );
    const positionWrist = turns.length === 0 || pullContact === undefined
      ? undefined
      : prepareTurnWrist(pullContact.contact, pullContact.axis, [
          { time: arrival?.time ?? holdStart, turn: 0 },
          ...turns,
          {
            time: withdrawal?.time ?? lowerTime,
            turn: remove ? turns[turns.length - 1]!.turn : 0,
          },
        ]);
    const elbow = prepareWardrobeFootBend(fittedKeys, resting.elbow);
    // Keep the fitted key goals for admission. Between them the arm follows
    // the timed guide and the trajectory checks the actual posed supports.
    const fittedPostures = new Map(fittedKeys.map(({ time, aimed }) => [time, aimed] as const));
    let samples: Map<number, IAutoMovieMotionHumanPosture> | undefined = new Map();
    function posture(t: number): IAutoMovieMotionHumanPosture {
      const known: IAutoMovieMotionHumanPosture | undefined = fittedPostures.get(t) ?? samples?.get(t);
      if (known !== undefined) return known;
      const wrist = wristFor(target(t));
      const aimed: IAutoMovieMotionHumanPosture = armGrip(
        support(t),
        positionWrist?.(wrist, t) ?? wrist,
        elbow(t),
        pullAt(t) ?? fixedAt(t),
      );
      samples?.set(t, aimed);
      return aimed;
    }
    function preparePosture(
      channels?: readonly AutoMovieMotionHumanChannel[],
    ): IAutoMovieMotionHumanActionPlan.Read {
      if (channels === undefined || channels.includes(limb)) return posture;
      return channels.includes(handBone) ? support : base.posture;
    }
    // The posed hand on the footwear's grip at the exchange's instants, within
    // the wearable contact's tolerance (`WARDROBE_GRIP_MISS`, the check
    // `prepareVerifyWardrobeGrip` makes): a hand that cannot hold the grip where
    // the foot takes the footwear is a reach this body lacks, not a wrong
    // wearable.
    const posedKeys: IWardrobeFootKeyPose[] = [];
    let maximumDepth: number = 0;
    let heelYaw: number | undefined;
    for (const { time, grip, aimed, pose: fitted, bones: fittedBones } of fittedKeys) {
      const pose: IAutoMoviePose = fitted ?? resolve(aimed).pose;
      const bones: IAutoMovieResolvedBones = fittedBones ?? readBones(pose);
      const contact: IAutoMovieVector3 | undefined = pullAt(time)?.contact;
      const displayed: IAutoMovieVector3 =
        contact === undefined
          ? gripPoint(bones)
          : AutoMovieEngineRigidTransform.preparePoint(
              AutoMovieEngineRigidTransform.bone(
                bones[AutoMovieEngineBoneIndex[handBone]]!,
              ),
            )(contact);
      const asked: IAutoMovieVector3 =
        contact === undefined
          ? grip.position
          : AutoMovieEngineRigidTransform.preparePoint(grip)(
              AutoMovieEngineVector3.subtract(contact, gripSite),
            );
      const miss: number = AutoMovieEngineVector3.distance(displayed, asked);
      if (miss > WARDROBE_GRIP_MISS)
        return refuseHumanMotion({
          kind: "reach",
          axis: "hand",
          value: 1000 * miss,
          feasible: {
            kind: "range",
            minimum: 0,
            maximum: 1000 * WARDROBE_GRIP_MISS,
            unit: "mm",
          },
          reason: `the ${hand} hand cannot hold ${params.prop} ${remove ? "by its heel counter" : "as it holds it"} where the ${side} foot ${remove ? "leaves" : "enters"} it: the posed grip misses by ${(1000 * miss).toFixed(1)} mm at ${time.toFixed(3)} s`,
          fix: "work the footwear from a body that reaches its grip beside the heel: a lower seat, or the foot presented nearer the hand",
        }, context.offset + time, displayed);
      if (bodyFront !== undefined && time === finish && pullContact !== undefined) {
        const requestedAxis = AutoMovieEngineQuaternion.rotateVector(
          grip.rotation,
          pullContact.axis,
        );
        const reachedAxis = AutoMovieEngineQuaternion.rotateVector(
          bones[AutoMovieEngineBoneIndex[handBone]]!.worldRotation,
          pullContact.axis,
        );
        // Pivot the shoe and foot together toward the wrist's attained pull
        // line, leaving the heel on its seat throughout the yaw correction.
        heelYaw = (180 / Math.PI) * Math.atan2(
          AutoMovieEngineVector3.cross(requestedAxis, reachedAxis).y,
          requestedAxis.x * reachedAxis.x + requestedAxis.z * reachedAxis.z,
        );
      }
      maximumDepth = Math.max(maximumDepth, depth(bones));
      posedKeys.push({ time, grip, pose });
    }
    const beginHeld: number = bodyFront === undefined ? gripTime : holdStart;
    const endHeld: number = bodyFront === undefined ? finish : lowerTime;
    const knots: number[] = posedKeys
      .filter(({ time }) => beginHeld < time && time < endHeld)
      .map(({ time }) => time);
    const start: number = remove ? gripTime : 0;
    const end: number = remove ? base.end : finish;

    const shell: ((time: number) => IAutoMovieRigidTransform) | undefined =
      removalSlide !== undefined
        ? (time) => removalSlide((time - passTime) / (finish - passTime))
        : rolledOffset === undefined
          ? undefined
          : (time) =>
              AutoMovieEngineRigidTransform.prepareCompose(target(time))(
                rolledOffset,
              );
    const {
      share,
    }: ReturnType<typeof AutoMovieEngineMotionSampling.prepareMinimumJerk> =
      AutoMovieEngineMotionSampling.prepareMinimumJerk();
    function prepareContact(
      read: IAutoMovieMotionHumanActionPlan.Read,
      closureOffset: IAutoMovieRigidTransform,
    ): IAutoMovieMotionHumanContactWindow {
      const grip: IAutoMovieMotionHumanContactWindow = wardrobeContact(
        params.prop,
        hand,
        start / base.end,
        end / base.end,
      );
      if (fixedAttachment) return grip;
      const carry =
        shell === undefined
          ? undefined
          : AutoMovieEngineRigidTransform.prepareParent(closureOffset);
      return {
        ...grip,
        // The round pull rolls and slides as the shell aligns to the foot. The
        // wall pinch instead pivots about its fixed pad contact. The admitted
        // shell frame keeps the opening square to the foot at `finish`.
        inHand: (
          ratio: number,
          grip?: IAutoMovieRigidTransform,
          readGrip?: (t: number) => IAutoMovieRigidTransform,
        ): IAutoMovieRigidTransform => {
          const time: number = start + ratio * (end - start);
          const t: number = Math.min(time, finish);
          const rollStart: number = remove ? gripTime : holdStart;
          const rollEnd: number = remove ? passTime : gripTime;
          const turned: number = (t - rollStart) / (rollEnd - rollStart);
          if (turned <= 0) return roll(entry.posture, target(t), turned);
          const prepared: IAutoMovieRigidTransform | undefined =
            t === time
              ? grip
              : shell === undefined
                ? undefined
                : readGrip?.(context.offset + t);
          const displayed: IAutoMovieRigidTransform =
            prepared ?? gripOf(read(t));
          // Custody composes this displacement before its stored closure offset.
          const full: IAutoMovieRigidTransform =
            shell === undefined
              ? AutoMovieEngineRigidTransform.prepareRelative(displayed)(
                  target(t),
                )
              : carry!(
                  AutoMovieEngineRigidTransform.prepareRelative(displayed)(
                    shell(t),
                  ),
                );
          const u: number = share(turned);
          return {
            position: AutoMovieEngineVector3.scale(full.position, u),
            rotation: AutoMovieEngineQuaternion.prepareSlerp(
              { x: 0, y: 0, z: 0, w: 1 },
              full.rotation,
            )(u),
          };
        },
      };
    }
    // The footwear rides the hand as an attached body while the foot is clear
    // of it: from the start of donning until the toes reach the opening, and
    // from the heel's clearing to the end of a removal. Its pose in the hand's
    // frame is fixed at the grip key and its shapes are the prop's own, as
    // MoveIt fixes an attached body in its link's frame when the grip closes
    // (moveit2 7c7fcaefc, moveit_core/robot_state/src/attached_body.cpp:
    // AttachedBody::AttachedBody, BSD-3-Clause). The receiving foot is no touch
    // link of it, so the material check alone verifies the passage between.
    const carriedFrom: number = remove ? finish : 0;
    const carriedTo: number = remove
      ? base.end
      : round !== undefined && !passage.raised ? passTime : firstLocked;
    const closing: IAutoMovieResolvedBones = readBones(
      posedKeys.find(({ time }) => time === gripTime)!.pose,
    );
    const carriedShoeAtGrip: IAutoMovieRigidTransform = remove
      ? AutoMovieEngineRigidTransform.prepareCompose(
          AutoMovieEngineRigidTransform.bone(
            closing[AutoMovieEngineBoneIndex[foot]]!,
          ),
        )(wornOffset!)
      : entryShoe;
    const heldShoe: IAutoMovieMotionHumanColliders.IFramed = {
      pose: AutoMovieEngineRigidTransform.prepareRelative(
        AutoMovieEngineRigidTransform.bone(
          (remove ? closing : entryBones)[AutoMovieEngineBoneIndex[handBone]]!,
        ),
      )(carriedShoeAtGrip),
      shapes: reader.prop.shapes ?? [],
    };
    // Each transport is admitted with the displayed supports and its own
    // swept path. The held grip keeps its branch through the slide and passage.
    const lay = (
      contact: IAutoMovieMotionHumanContactWindow,
    ): IAutoMovieMotionHumanActionPlan => {
      const plan: IAutoMovieMotionHumanActionPlan = {
        ...base,
        events: [
          ...base.events,
          { name: "footwearReady", time: gripTime },
          { name: "footwearOpening", time: passTime },
          {
            name: remove ? "footwearClear" : "footwearWorn",
            time: finish,
          },
          { name: "relax", time: base.end },
        ],
        contacts: [...base.contacts, contact],
        hands: [hand],
        ...(remove
          ? {
              holds: [{
                prop: params.prop,
                side: hand,
                start: gripTime / base.end,
                site: removal!.site,
                grip: removal!.grip,
                axialRoll: false,
              }],
            }
          : { wears: [{ prop: params.prop, bone: foot, start: finish / base.end }] }),
        posture,
        preparePosture,
      };
      const props = {
        context,
        side: hand,
        certificateOnly: !fixedAttachment && !precisePull && holdSeed === undefined,
        base: { ...base, posture: support },
        rest,
        plan,
      } as const;
      // Continue the approach's displayed arm onto the fitted pull. Donning
      // releases the shoe before the hand retreats, as MoveIt Task Constructor
      // detaches the placed object before moving the hand away (8762faeab116,
      // demo/src/pick_place_task.cpp, BSD-3-Clause).
      const retreats: boolean = !remove && finish < base.end - 1e-9;
      const layout: NonNullable<ITrajectoryArmGoalProps["transports"]> =
        holdSeed !== undefined
          ? [
              {
                start: 0,
                ready: firstLocked,
                relax: firstLocked,
                end: firstLocked,
                knots: knots.filter((time) => time < firstLocked),
                hold: holdSeed,
              },
              {
                start: firstLocked,
                ready: firstLocked,
                relax: finish,
                end: retreats ? finish : base.end,
                knots: knots.filter(
                  (time) => firstLocked < time && (!retreats || time < finish),
                ),
                hold: holdSeed,
              },
              ...(retreats
                ? [{
                    start: finish,
                    ready: finish,
                    relax: finish,
                    end: base.end,
                    knots: knots.filter((time) => finish < time),
                  }]
                : []),
            ]
          : passage.raised
            ? [{ start: 0, ready: firstLocked, relax: finish, end: base.end, knots }]
            : approachLift === undefined
              ? [{ start: 0, ready: gripTime, relax: finish, end: base.end, knots }]
              : [
                  { start: 0, ready: holdStart, relax: holdStart, end: holdStart },
                  {
                    start: holdStart,
                    ready: beginHeld,
                    relax: endHeld,
                    end: lowerTime,
                    knots,
                  },
                  {
                    start: lowerTime,
                    ready: base.end,
                    relax: base.end,
                    end: base.end,
                  },
                ];
      // The carried shoe joins exactly the spans between its attachment and
      // its release.
      const [first, ...later] = splitWardrobeFootSpans(
        splitWardrobeFootSpans(layout, carriedFrom),
        carriedTo,
      ).map((span) =>
        carriedFrom <= span.start && span.end <= carriedTo
          ? { ...span, held: heldShoe }
          : span,
      );
      const { hold, held, ...span } = first!;
      return trajectoryArmGoal({
        ...props,
        ...(hold === undefined ? {} : { hold }),
        ...(held === undefined ? {} : { held }),
        span,
        ...(later.length === 0 ? {} : { transports: later }),
      });
    };
    function prepareShown(
      source: IAutoMovieMotionHumanActionPlan,
      contact: IAutoMovieMotionHumanContactWindow,
    ): IAutoMovieMotionHumanActionPlan {
      if (contact.inHand === undefined) return source;
      // The shell follows the admitted wrist, whose turn can differ from the
      // grip fitted before the trajectory was laid.
      const closureOffset: IAutoMovieRigidTransform =
        wornOffset === undefined
          ? offset
          : (() => {
              const closure: IAutoMovieMotionHumanPosture =
                source.posture(gripTime);
              return AutoMovieEngineRigidTransform.prepareRelative(
                gripOf(closure),
              )(
                AutoMovieEngineRigidTransform.prepareCompose(footBone(closure))(
                  wornOffset,
                ),
              );
            })();
      const placed: IAutoMovieMotionHumanContactWindow = prepareContact(
        source.posture,
        closureOffset,
      );
      const { prepare, ...prepared } = source;
      return {
        ...prepared,
        contacts: source.contacts.map((window) =>
          window.inHand === contact.inHand
            ? { ...window, inHand: placed.inHand! }
            : window,
        ),
        ...(prepare === undefined
          ? {}
          : {
              prepare: (): ReturnType<typeof mapPreparedHumanPlan> => mapPreparedHumanPlan(
                source,
                (plan: IAutoMovieMotionHumanActionPlan): IAutoMovieMotionHumanActionPlan =>
                  prepareShown(plan, contact),
              ),
            }),
      };
    }
    function gripFrame(bones: IAutoMovieResolvedBones): IAutoMovieRigidTransform {
      return {
        position: gripPoint(bones),
        rotation: bones[AutoMovieEngineBoneIndex[handBone]]!.worldRotation,
      };
    }
    function attached(
      bones: IAutoMovieResolvedBones,
      local: IAutoMovieRigidTransform,
    ): IAutoMovieRigidTransform {
      return AutoMovieEngineRigidTransform.prepareCompose(gripFrame(bones))(
        local,
      );
    }
    function checkShown(
      source: IAutoMovieMotionHumanActionPlan,
      activeContact: IAutoMovieMotionHumanContactWindow,
    ): Declined | undefined {
      if (checkMaterial === undefined) return;
      const index: number = AutoMovieEngineBoneIndex[foot];
      const transfer: number = remove ? gripTime : finish;
      const events: number[] = [...new Set([0, ...keys, lowerTime, base.end])]
        .sort((a, b) => a - b);
      const samples: Set<number> = new Set(events);
      // Read signed material at the arm audit frames and all transfer seams.
      // The arm trajectory separately checks its swept clearance.
      for (let i: number = 1; i < events.length; ++i)
        for (const time of readHumanArmFrameGrid(events[i - 1]!, events[i]!))
          samples.add(time);
      const bonesAt = (time: number): IAutoMovieResolvedBones => {
        const pose: IAutoMoviePose = resolve(source.posture(time)).pose;
        return readBones(remove && time >= transfer ? gripping(pose) : pose);
      };
      const footFrame = (bones: IAutoMovieResolvedBones): IAutoMovieRigidTransform =>
        AutoMovieEngineRigidTransform.bone(bones[index]!);
      function carriedAt(
        bones: IAutoMovieResolvedBones,
        time: number,
        local: IAutoMovieRigidTransform,
      ): IAutoMovieRigidTransform {
        const handFrame: IAutoMovieRigidTransform = gripFrame(bones);
        if (activeContact.inHand === undefined)
          return AutoMovieEngineRigidTransform.prepareCompose(handFrame)(local);
        const span: number = end - start;
        const ratio: number =
          span > 0 ? Math.min(1, Math.max(0, (time - start) / span)) : 1;
        return AutoMovieEngineRigidTransform.prepareCompose(
          AutoMovieEngineRigidTransform.prepareCompose(handFrame)(
            activeContact.inHand(ratio, handFrame),
          ),
        )(local);
      }
      const handover: IAutoMovieResolvedBones = bonesAt(transfer);
      const shoeAtTransfer: IAutoMovieRigidTransform = wornOffset === undefined
        ? carriedAt(handover, transfer, offset)
        : AutoMovieEngineRigidTransform.prepareCompose(footFrame(handover))(
            wornOffset,
          );
      const received: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareRelative(
        remove ? gripFrame(handover) : footFrame(handover),
      )(shoeAtTransfer);
      const release = remove ? undefined : checkMaterial.prepareRelease(handover, shoeAtTransfer);
      for (const time of [...samples].sort((a, b) => a - b)) {
        const bones: IAutoMovieResolvedBones = time === transfer
          ? handover
          : bonesAt(time);
        const carries: boolean = remove ? time >= transfer : time < transfer;
        const shoe: IAutoMovieRigidTransform = carries
          ? carriedAt(bones, time, remove ? received : offset)
          : AutoMovieEngineRigidTransform.prepareCompose(footFrame(bones))(
              remove ? wornOffset! : received,
            );
        if (precisePull && firstLocked <= time && time <= lastLocked && !clearsFloor(bones))
          return heldRefusal(time, "floor-clear", shoe.position);
        const obstruction: IWardrobeFootMaterialWitness | undefined =
          release !== undefined && transfer <= time
            ? release(bones, shoe, recoveryProgress((time - transfer) / (base.end - transfer)))
            : checkMaterial(bones, shoe, carries);
        if (obstruction !== undefined) return materialRefusal(obstruction, time, context.offset + time, shoe.position);
      }
      return undefined;
    }
    const value: IWardrobeFootPreparation = {
      clock: suggested,
      depth: maximumDepth,
      keys: posedKeys,
      ...(heelYaw === undefined ? {} : { heelYaw }),
      certify: () => {
        const contact: IAutoMovieMotionHumanContactWindow = prepareContact(posture, offset);
        const shown: IAutoMovieMotionHumanActionPlan = lay(contact);
        samples = undefined;
        supports = undefined;
        // Even a round pull with no material sweep can fail an arm transport.
        // Only an admitted transport can transfer the shoe at clearance.
        const settled: ReturnType<typeof readPreparedHumanPlan> = readPreparedHumanPlan(shown);
        if (!settled.success) return { ...settled, value: null };
        const prepared: IAutoMovieMotionHumanActionPlan = prepareShown(settled.value, contact);
        if (checkMaterial !== undefined) {
          const activeContact: IAutoMovieMotionHumanContactWindow =
            prepared.contacts.find(
              (window: IAutoMovieMotionHumanContactWindow): boolean =>
                window.kind === "grip" &&
                window.support.kind === "prop" &&
                window.support.subject === params.prop,
            ) ?? contact;
          const obstruction: Declined | undefined = checkShown(prepared, activeContact);
          if (obstruction !== undefined)
            return keepWarnings<() => IAutoMovieMotionHumanActionPlan>(settled.warnings, obstruction);
        }
        return { ...settled, value: (): IAutoMovieMotionHumanActionPlan => prepared };
      },
    };
    return { success: true, value };
  }
}
