import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IWardrobePropParams } from "../apparel/hands/IWardrobePropParams";
import { prepareWardrobeBone } from "../apparel/hands/prepareWardrobeBone";
import { wardrobeAffordanceFrame } from "../apparel/hands/wardrobeAffordanceFrame";
import { BEND_LOWER_REACH } from "../arm-placement/BEND_LOWER_REACH";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { HUMAN_TRUNK_POSE_RHYTHM } from "../compose/HUMAN_TRUNK_POSE_RHYTHM";
import { prepareHumanFootSockets } from "../foot-support/prepareHumanFootSockets";
import { preparePickUpPostureShoulder } from "../prop-handling/preparePickUpPostureShoulder";
import { UP } from "../reference-frames/UP";
import { prepareHumanTrunkPoseBend } from "../trunk-pose/prepareHumanTrunkPoseBend";
import { prepareHumanTrunkPoseBendRoom } from "../trunk-pose/prepareHumanTrunkPoseBendRoom";
import { prepareHumanTrunkPoseHingeRoom } from "../trunk-pose/prepareHumanTrunkPoseHingeRoom";
import { prepareHumanTrunkPoseTwist } from "../trunk-pose/prepareHumanTrunkPoseTwist";
import { prepareHumanTrunkPosePelvisPitch } from "../trunk-posture/prepareHumanTrunkPosePelvisPitch";
import type { IWardrobeFootPassage } from "./IWardrobeFootPassage";
import type { IWardrobeFootPassageSetup } from "./IWardrobeFootPassageSetup";
import type { IWardrobeFootPresentation } from "./IWardrobeFootPresentation";
import type { IWardrobeFootprint } from "./IWardrobeFootprint";
import { WARDROBE_FOOT_AIR } from "./WARDROBE_FOOT_AIR";
import { WARDROBE_FOOT_PHASES } from "./WARDROBE_FOOT_PHASES";
import { prepareWardrobeFootOutboard } from "./prepareWardrobeFootOutboard";
import type { wardrobeFootMaterial } from "./wardrobeFootMaterial";
import type { IFootPose } from "./wardrobe-foot-passage/IFootPose";
import type { IFooting } from "./wardrobe-foot-passage/IFooting";
import type { IShell } from "./wardrobe-foot-passage/IShell";
import type { IWristDistances } from "./wardrobe-foot-passage/IWristDistances";
import { footSocketBones } from "./wardrobe-foot-passage/footSocketBones";
import { nearestWrist } from "./wardrobe-foot-passage/nearestWrist";
import { prepareBetween } from "./wardrobe-foot-passage/prepareBetween";
import { prepareBounds } from "./wardrobe-foot-passage/prepareBounds";
import { prepareFootwearHeelFrame } from "./wardrobe-foot-passage/prepareFootwearHeelFrame";
import { prepareFootwearLean } from "./wardrobe-foot-passage/prepareFootwearLean";
import { preparePlaced } from "./wardrobe-foot-passage/preparePlaced";
import { prepareReadFootBones } from "./wardrobe-foot-passage/prepareReadFootBones";
import { prepareWardrobeFootLegFeasible } from "./wardrobe-foot-passage/prepareWardrobeFootLegFeasible";
import { without } from "./wardrobe-foot-passage/without";
import { wardrobeFootSideBend } from "./wardrobeFootSideBend";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Keep the seat and other foot fixed while the working foot passes into or out
 * of footwear, toes first.
 *
 * The seated reach to one's own foot on the floor, without crossing the legs,
 * holds the hip at 89 to 90 plus or minus 10 to 11 degrees of flexion and the
 * knee at 77 plus or minus 9 (right foot) or 78 plus or minus 9 (left)
 * (Hyodo et al. 2017, Braz J Phys Ther 21:159, tasks 6 and 7, tying
 * shoelaces, Table 2, https://pmc.ncbi.nlm.nih.gov/articles/PMC5537477/).
 * The hip keeps the seated entry's flexion, within that range, and the
 * presentation's abduction, and the knee takes the presentation's flexion,
 * which sets the foot forward of the knee where it wears the footwear: flat,
 * its heel on the footwear's heel seat. When the seated hand cannot reach the
 * floor exchange, a raised exchange places the shoe with the foot above
 * the floor. Seated leg raising precedes insertion in Miyadera and Furuta
 * 2019, Table 2 (https://pmc.ncbi.nlm.nih.gov/articles/PMC6451954/).
 * Above it the foot hovers toes down, turned about its toe tip: its toes
 * clear the footwear's walls by the air, and its heel clears the rear pull by
 * the air, so the footwear slides in under the foot from beside it with the
 * hand beside the heel. Putting on, the foot rises from its plant to the
 * hover, the footwear slides in under it, the toes go down into the footwear
 * and the heel follows; taking off retraces this, the heel out, the toes up,
 * the footwear slid out beside the foot, and the foot back to its plant. No
 * study gives the trunk's angle. The pelvis and spine share the inclination
 * the wrist needs while the seat socket and opposite foot keep their supports.
 * The preferred presentation keeps the wrist within `BEND_LOWER_REACH` of
 * the working arm's span at both shoe placements.
 * Parameter context: The live seated entry.
 * Parameter side: The working foot.
 * Parameter hand: The hand that works the footwear.
 * Parameter remove: Whether the foot leaves the footwear instead of entering
 * it.
 * Parameter shell: The admitted shell sites, holding fingers' height above the
 * sole and working wrist at the footwear's world frame.
 * Parameter start: The seated posture with any retained grip already placed.
 * Returns: The setup the presentations share, read once with the entered
 * foot's frame, and the passage of each presentation
 * (`wardrobeFootPresentations`): the plan, its events `footRaised`,
 * `footLowering` and `footDown`, the footwear on the floor where the foot
 * wears it and beside it; a presentation whose grip no lean within the
 * spine's range brings within its reach refuses.
 */
export function wardrobeFootPassage(
  context: IAutoMovieMotionHumanActionContext<IWardrobePropParams>,
  side: AutoMovieHumanSide,
  hand: AutoMovieHumanSide,
  remove: boolean,
  { opening, wear, pull, fingerHeight, wrist, clearWrist }: IShell,
  start: IAutoMovieMotionHumanPosture = context.entry.posture,
  material?: ReturnType<typeof wardrobeFootMaterial>,
): IWardrobeFootPassageSetup {
  const { entry, body }: typeof context = context;
  const part: AutoMovieHumanoidBone =
    side === "left" ? "leftFoot" : "rightFoot";
  const other: AutoMovieHumanSide = side === "left" ? "right" : "left";
  const opposite: AutoMovieHumanoidBone = `${other}Foot`;
  const oppositeLeg: "leftLeg" | "rightLeg" = `${other}Leg`;
  const thigh: AutoMovieHumanoidBone =
    side === "left" ? "leftUpperLeg" : "rightUpperLeg";
  const knee: AutoMovieHumanoidBone =
    side === "left" ? "leftLowerLeg" : "rightLowerLeg";
  // The limb goals the passage starts from, without the working foot's.
  const unplaced: IAutoMovieMotionHumanPosture["limbs"] = without(
    start.limbs,
    side,
  );
  const footBones: readonly AutoMovieHumanoidBone[] = [part, `${side}Toes`];
  const socketBones: readonly AutoMovieHumanoidBone[] = footSocketBones(
    body,
    side,
  );
  // Fitting the wear frame and checking the aperture share collider bounds.
  const place: ReturnType<typeof preparePlaced> = preparePlaced(body, side);
  const fitted: ReturnType<typeof prepareFootwearHeelFrame> =
    prepareFootwearHeelFrame(body, side, place, [...footBones, ...socketBones]);
  const readFootprint: ReturnType<typeof prepareReadFootBones> =
    prepareReadFootBones(body, footBones);
  const { share }: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const turnFoot = AutoMovieEngineQuaternion.prepareAxisAngle(UP);
  const weights = {
    lumbar: HUMAN_TRUNK_POSE_RHYTHM.lumbar,
    thoracic: HUMAN_TRUNK_POSE_RHYTHM.thorax,
    cervical: 0,
  };
  const bendSpine: ReturnType<typeof prepareHumanTrunkPoseBend> =
    prepareHumanTrunkPoseBend(body, weights);
  const twistSpine: ReturnType<typeof prepareHumanTrunkPoseTwist> =
    prepareHumanTrunkPoseTwist(body, weights, false);
  const pitchPelvis: ReturnType<typeof prepareHumanTrunkPosePelvisPitch> =
    prepareHumanTrunkPosePelvisPitch();
  const hingeRoom: ReturnType<typeof prepareHumanTrunkPoseHingeRoom> =
    prepareHumanTrunkPoseHingeRoom(body);
  const shoulder: ReturnType<typeof preparePickUpPostureShoulder> =
    preparePickUpPostureShoulder(context, hand);
  const otherShoulder: ReturnType<typeof preparePickUpPostureShoulder> =
    preparePickUpPostureShoulder(context, hand === "left" ? "right" : "left");
  const shoulderAtEntry: IAutoMovieVector3 = shoulder(start);
  const workingSide: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    shoulderAtEntry,
    otherShoulder(start),
  );
  const seat: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.sockets.seat;
  const seatBone: ReturnType<typeof prepareWardrobeBone> =
    prepareWardrobeBone(body, seat.bone);
  const partIndex: number = AutoMovieEngineBoneIndex[part];
  const kneeIndex: number = AutoMovieEngineBoneIndex[knee];
  const joints: IAutoMovieMotionHumanPosture["joints"] = { ...start.joints };
  for (const joint of entry.pose.joints)
    if (joint.bone === thigh || joint.bone === knee || joint.bone === part)
      joints[joint.bone] = [
        joint.flexion ?? 0,
        joint.abduction ?? 0,
        joint.twist ?? 0,
      ];

  // The footwear's own heights above its sole's underside: the heel seat,
  // the walls' rim and the rear pull.
  const seatHeight: number = wear.frame.translation.y;
  const rim: number = opening.frame.translation.y - seatHeight;
  const pullHeight: number = pull.frame.translation.y;
  const underWear: ReturnType<typeof AutoMovieEngineRigidTransform.prepareParent> =
    AutoMovieEngineRigidTransform.prepareParent(wardrobeAffordanceFrame(wear));

  // The foot as entered, the seat socket the lean keeps, and the phases.
  const kneeBones: readonly AutoMovieHumanoidBone[] = [part, knee];
  const bentBones: ReturnType<typeof prepareReadFootBones> =
    prepareReadFootBones(body, kneeBones);
  const entered: IAutoMovieResolvedBones = preparePoseBones(body, [
    part,
    opposite,
    `${other}LowerLeg`,
    seat.bone,
    ...socketBones,
  ])(entry.pose);
  const ankle: IAutoMovieResolvedBone = entered[partIndex]!;
  const entryFoot: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.bone(ankle);
  // A prepared predecessor can supply only joint angles. Anchor the support
  // leg to its displayed ankle and knee before giving the pelvis any pitch.
  const supportAnkle: IAutoMovieResolvedBone =
    entered[AutoMovieEngineBoneIndex[opposite]]!;
  const supportKnee: IAutoMovieVector3 =
    entered[AutoMovieEngineBoneIndex[`${other}LowerLeg`]]!.worldPosition;
  const supportLeg: IAutoMovieHumanLimbGoal = {
    point: supportAnkle.worldPosition,
    rotation: supportAnkle.worldRotation,
    bend: supportKnee,
    planted: true,
  };
  // Turn the upper arm across the gap from the planted knee to the working
  // ankle. Shift the trunk toward the midpoint of that gap while the pelvis
  // keeps its seat and the support knee remains over its planted ankle.
  const acrossSupport: number =
    hand === side
      ? 0
      : Math.max(
          0,
          AutoMovieEngineVector3.dot(
            AutoMovieEngineVector3.subtract(supportKnee, ankle.worldPosition),
            AutoMovieEngineVector3.normalize(workingSide),
          ),
        );
  const towardFoot: number = (side === "left" ? 180 : -180) / Math.PI;
  const crossTurn: number =
    towardFoot * Math.atan2(acrossSupport, body.measure.upperArm);
  const crossBend: number =
    towardFoot * Math.atan2(acrossSupport / 2, body.measure.shank);
  const [heel0, , toe0]: ReturnType<ReturnType<typeof prepareHumanFootSockets>> =
    prepareHumanFootSockets(body, side)(entered);
  const plantFoot: IFootPose = {
    point: entryFoot.position,
    rotation: entryFoot.rotation,
  };
  function socket(bone: IAutoMovieRigidTransform): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      bone.position,
      AutoMovieEngineQuaternion.rotateVector(bone.rotation, seat.point),
    );
  }
  const occupied: IAutoMovieVector3 = socket(
    AutoMovieEngineRigidTransform.bone(
      entered[AutoMovieEngineBoneIndex[seat.bone]]!,
    ),
  );
  // The level axis along which the working shoulder clears the posed leg.
  const lateral: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
    ...workingSide,
    y: 0,
  });
  const outboard =
    hand !== side
      ? undefined
      : prepareWardrobeFootOutboard(body, side, shoulderAtEntry, lateral);
  const span: number = body.measure.upperArm + body.measure.forearm;
  const preferred: number = BEND_LOWER_REACH * span;
  const legFeasible = material === undefined ? undefined : prepareWardrobeFootLegFeasible(body, material);
  const spineRoom: number = prepareHumanTrunkPoseBendRoom(body, 0, weights)(
    start,
    1,
  );
  // A side bend toward the working foot: +1 to the performer's left.
  const toward: number = Math.sign(towardFoot);
  const sideRoom: number = prepareHumanTrunkPoseBendRoom(body, 1, weights)(
    start,
    toward,
  );
  const up: number = 0.62 * (context.tempo ?? 1);
  const wait: number = 2.4 * (context.tempo ?? 1);
  const total: number = 2 * up + wait;
  const grip: number = up + wait * WARDROBE_FOOT_PHASES.grip;
  const pass: number = up + wait * WARDROBE_FOOT_PHASES.pass;
  const finish: number = up + wait * WARDROBE_FOOT_PHASES.finish;
  const midway: number = remove ? (grip + pass) / 2 : (pass + finish) / 2;
  const contacts: IAutoMovieMotionHumanContactWindow[] = entry.supports
    .filter(
      (contact: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        contact.part !== part,
    )
    .map(
      (
        contact: IAutoMovieMotionHumanEntryState.ISupport,
      ): IAutoMovieMotionHumanContactWindow => ({
        ...contact,
        start: 0,
        end: 1,
      }),
    );
  const plant: IAutoMovieMotionHumanEntryState.ISupport | undefined =
    entry.supports.find(
      (contact: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        contact.part === part,
    );
  if (plant !== undefined)
    contacts.push({ ...plant, start: 0, end: 0 }, { ...plant, start: 1, end: 1 });

  // The posture with the seat socket fixed as the pelvis and spine incline.
  function leanedAt(
    ratio: number,
    pitch: number,
    pelvisRoom: number = 0,
    sideBend: number = crossBend,
  ): IAutoMovieMotionHumanPosture {
    const inclination: number = pitch * ratio;
    const pelvis: number = pitchPelvis(inclination, pelvisRoom);
    const flexed: IAutoMovieMotionHumanPosture = bendSpine(
      { ...start, pitch: start.pitch + pelvis },
      inclination - pelvis,
      sideBend * ratio,
    );
    const turn: number = crossTurn * ratio;
    const leaned: IAutoMovieMotionHumanPosture =
      turn === 0 ? flexed : twistSpine(flexed, turn);
    return {
      ...leaned,
      root: AutoMovieEngineVector3.add(
        leaned.root,
        AutoMovieEngineVector3.subtract(occupied, socket(seatBone(leaned))),
      ),
    };
  }
  const upright: IAutoMovieMotionHumanPosture = leanedAt(0, 0);

  // The working shoulder's offset along `lateral` from its entry at a lean
  // and a side bend toward the working foot, read on the bent trunk itself.
  function lateralOffset(
    pitch: number,
    pelvisRoom: number,
  ): (bend: number) => number {
    return (bend: number): number =>
      AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(
          shoulder(leanedAt(1, pitch, pelvisRoom, toward * bend)),
          shoulderAtEntry,
        ),
        lateral,
      );
  }

  // The seat and trunk do not depend on the foot's changing goal.
  function withFoot(
    trunk: IAutoMovieMotionHumanPosture,
    at: IFootPose,
    bend: IAutoMovieVector3,
  ): IAutoMovieMotionHumanPosture {
    const goal: IAutoMovieHumanLimbGoal = {
      point: at.point,
      rotation: at.rotation,
      bend,
    };
    return {
      ...trunk,
      root: { ...trunk.root },
      limbs: {
        ...start.limbs,
        [oppositeLeg]: supportLeg,
        ...(side === "left" ? { leftLeg: goal } : { rightLeg: goal }),
      },
    };
  }

  // A knee flexion and hip side angle's footing.
  function footing(
    flexion: number,
    abduction: number,
    yaw: number,
    exchangeHeight: number,
  ): IAutoMovieResult<IFooting, IAutoMovieMotionError, null> {
    // The knee at its flexion and the hip at its side angle set the ankle
    // forward. A bare foot rises by the heel seat onto the footwear's sole.
    const flexed: IAutoMovieMotionHumanPosture = {
      ...start,
      limbs: unplaced,
      joints: {
        ...joints,
        [thigh]: [joints[thigh]![0], abduction, joints[thigh]![2]],
        [knee]: [flexion, joints[knee]![1], joints[knee]![2]],
      },
    };
    const bent: IAutoMovieResolvedBones = bentBones(flexed);
    const reached: IAutoMovieVector3 = bent[partIndex]!.worldPosition;
    const shift: IAutoMovieVector3 = {
      x: reached.x - ankle.worldPosition.x,
      y: (remove ? 0 : seatHeight) + exchangeHeight,
      z: reached.z - ankle.worldPosition.z,
    };
    const heel: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      heel0!.point,
      shift,
    );
    const rotation = yaw === 0 ? undefined : turnFoot(yaw);
    function aroundHeel(point: IAutoMovieVector3): IAutoMovieVector3 {
      const shifted = AutoMovieEngineVector3.add(point, shift);
      return rotation === undefined
        ? shifted
        : AutoMovieEngineVector3.add(
            heel,
            AutoMovieEngineQuaternion.rotateVector(
              rotation,
              AutoMovieEngineVector3.subtract(shifted, heel),
            ),
          );
    }
    const worn: IFootPose = {
      point: aroundHeel(ankle.worldPosition),
      rotation:
        rotation === undefined
          ? ankle.worldRotation
          : AutoMovieEngineQuaternion.multiply(rotation, ankle.worldRotation),
    };
    const toe: IAutoMovieVector3 = aroundHeel(toe0!.point);
    const bend: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      bent[kneeIndex]!.worldPosition, UP, exchangeHeight,
    );
    const wearing: IAutoMovieMotionHumanPosture = withFoot(upright, worn, bend);
    const placed: IAutoMovieRigidTransform = underWear(fitted(wearing));
    const placedGrip: ReturnType<typeof wrist> = wrist(placed);
    if (!placedGrip.success) return placedGrip;
    const { wrist: originalHand, heel: heelHandle }: NonNullable<typeof placedGrip.value> = placedGrip.value;
    const seatedHand: IAutoMovieMotionHumanHand.IWrist =
      clearWrist?.(placed, wearing, originalHand, placed.position.y - exchangeHeight, heelHandle) ??
      originalHand;
    const rolled: boolean = seatedHand !== originalHand;
    const pulled: number =
      Math.max(pullHeight, fingerHeight(placed, seatedHand, rolled)) - seatHeight;

    // The hover: the foot turned heel up about its toe tip by the least angle
    // whose heel clears the pull and its gripping fingers by the air once
    // the toes clear the rim by it.
    const lever: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(heel, toe);
    const across: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.cross(lever, { x: 0, y: 1, z: 0 }),
    );
    const turning: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
      across,
      lever,
    );
    const axis: IAutoMovieVector3 =
      turning.y >= 0 ? across : AutoMovieEngineVector3.scale(across, -1);
    const sweep: number = Math.abs(turning.y);
    const radius: number = Math.hypot(lever.y, sweep);
    // The toe pivot can raise the heel only as far as its radius permits.
    // Any additional room the hand needs comes from lifting the toe as well.
    const lift: number = Math.max(
      heel.y + rim + WARDROBE_FOOT_AIR - toe.y,
      pulled + WARDROBE_FOOT_AIR - (radius - lever.y),
    );
    const rise: number = Math.max(0, pulled + WARDROBE_FOOT_AIR - lift);
    const pitch: number =
      rise === 0
        ? 0
        : Math.asin(Math.min(1, (lever.y + rise) / radius)) -
          Math.atan2(lever.y, sweep);
    // Bind the toe pivot and hinge axis once, as Godot's hinge binds its joint
    // frame before evaluation. Only the heel raise and foot lift vary in time.
    const ankleFromToe: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      worn.point,
      toe,
    );
    const heelTurn: ReturnType<
      typeof AutoMovieEngineQuaternion.prepareAxisAngle
    > = AutoMovieEngineQuaternion.prepareAxisAngle(axis);
    function hover(lifted: number, heelUp: number): IFootPose {
      const turn: IAutoMovieQuaternion = heelTurn(
        (pitch * heelUp * 180) / Math.PI,
      );
      return {
        point: AutoMovieEngineVector3.add(
          AutoMovieEngineVector3.add(
            toe,
            AutoMovieEngineQuaternion.rotateVector(turn, ankleFromToe),
          ),
          { x: 0, y: lift * lifted, z: 0 },
        ),
        rotation: AutoMovieEngineQuaternion.multiply(turn, worn.rotation),
      };
    }
    // Place the shoe beside the working foot on the reaching arm's side.
    const outward: number =
      AutoMovieEngineVector3.dot(across, workingSide) >= 0 ? 1 : -1;
    const beside: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.addScaled(
        placed.position,
        across,
        outward * (opening.width! + WARDROBE_FOOT_AIR),
      ),
      rotation: placed.rotation,
    };
    const seatedWrist: IAutoMovieVector3 = seatedHand.point;
    const besideGrip: ReturnType<typeof wrist> | undefined = rolled ? undefined : wrist(beside);
    const warnings: readonly IAutoMovieMotionError[] = [
      ...(placedGrip.warnings ?? []),
      ...(besideGrip?.warnings ?? []),
    ];
    const findings: { warnings?: typeof warnings } = warnings.length === 0 ? {} : { warnings };
    if (besideGrip?.success === false) return { ...besideGrip, ...findings };
    const besideWrist: IAutoMovieVector3 = besideGrip === undefined
      ? AutoMovieEngineVector3.add(
          seatedWrist,
          AutoMovieEngineVector3.subtract(beside.position, placed.position),
        )
      : besideGrip.value.wrist.point;
    const hovered: IFootPose = hover(1, 1);
    const hovering: IAutoMovieMotionHumanPosture = withFoot(
      upright,
      hovered,
      bend,
    );
    const toesPlanted = withFoot(upright, hover(0, 1), bend);
    if (legFeasible !== undefined && ![wearing, toesPlanted, hovering].every(legFeasible))
      return { ...legRefusal(), ...findings };
    const pelvisRoom: number = Math.min(
      hingeRoom(withFoot(upright, plantFoot, bend)),
      hingeRoom(wearing),
      hingeRoom(hovering),
    );
    const limit: number = Math.min(
      spineRoom + pelvisRoom,
      spineRoom / (1 - HUMAN_TRUNK_POSE_RHYTHM.pelvis),
    );
    // During a same-side reach, lower the arm beside the working leg. The
    // Read the outboard shoulder clearance at each reach's actual lean.
    const requiredOffset: number = outboard === undefined ? 0 : Math.max(
      outboard(wearing, seatedWrist),
      outboard(toesPlanted, seatedWrist),
      outboard(hovering, seatedWrist),
      outboard(hovering, besideWrist),
    );
    const bends = new Map<number, number>();
    function sideBend(pitch: number): number {
      if (outboard === undefined) return crossBend;
      const known = bends.get(pitch);
      if (known !== undefined) return known;
      const bend = toward * wardrobeFootSideBend(requiredOffset, sideRoom, lateralOffset(pitch, pelvisRoom));
      bends.set(pitch, bend);
      return bend;
    }
    const distances: Map<number, IWristDistances> = new Map();
    function distanceAt(pitch: number): IWristDistances {
      const known: IWristDistances | undefined = distances.get(pitch);
      if (known !== undefined) return known;
      const from: IAutoMovieVector3 = shoulder(
        leanedAt(1, pitch, pelvisRoom, sideBend(pitch)),
      );
      const distance: IWristDistances = {
        seated: AutoMovieEngineVector3.distance(from, seatedWrist),
        beside: AutoMovieEngineVector3.distance(from, besideWrist),
      };
      distances.set(pitch, distance);
      return distance;
    }
    const common = prepareFootwearLean(
      (pitch) => {
        const { seated, beside } = distanceAt(pitch);
        return Math.max(seated, beside);
      },
      limit,
      preferred,
    );
    // When one lean cannot reach both targets, each endpoint keeps its own
    // supported reach while the footwear moves between them.
    const separate =
      common.nearest.value <= preferred
        ? undefined
        : {
            seated: prepareFootwearLean(
              (pitch) => distanceAt(pitch).seated,
              limit,
              preferred,
            ),
            beside: prepareFootwearLean(
              (pitch) => distanceAt(pitch).beside,
              limit,
              preferred,
            ),
          };
    const value: IFooting = {
      worn,
      hover,
      hovered,
      bend,
      placed,
      beside,
      ...(rolled ? { rolledWrist: seatedHand } : {}),
      pelvisRoom,
      sideBend,
      common,
      separate,
    };
    return { success: true, value, ...findings };
  }

  // The preferred and range leans use the same six footings. Prepare each
  // on first use so a later presentation does no work before it is tried.
  const footings: Map<number, Map<number, ReturnType<typeof footing>>> = new Map();
  const heightsByFooting: WeakMap<IFooting, Map<number, ReturnType<typeof footing>>> = new WeakMap<IFooting, Map<number, ReturnType<typeof footing>>>();
  return { entryFoot, at: passageAt };

  function passageAt(
    presentation: IWardrobeFootPresentation,
    yaw: number = 0,
  ): IAutoMovieResult<IWardrobeFootPassage, IAutoMovieMotionError, null> {
    let hips: ReturnType<typeof footings.get> = footings.get(
      presentation.knee,
    );
    if (hips === undefined) {
      hips = new Map();
      footings.set(presentation.knee, hips);
    }
    let prepared: ReturnType<typeof footing> | undefined =
      yaw === 0 ? hips.get(presentation.abduction) : undefined;
    if (prepared === undefined) {
      prepared = footing(presentation.knee, presentation.abduction, yaw, 0);
      if (yaw === 0) hips.set(presentation.abduction, prepared);
    }
    if (!prepared.success) return prepared;
    let at: NonNullable<typeof prepared.value> = prepared.value;
    let warnings: typeof prepared.warnings = prepared.warnings;
    let exchangeHeight: number = 0;
    if (presentation.raised === true) {
      const heights: Map<number, ReturnType<typeof footing>> = heightsByFooting.get(at) ?? new Map<number, ReturnType<typeof footing>>([[0, prepared]]);
      heightsByFooting.set(at, heights);
      function readHeight(height: number): ReturnType<typeof footing> {
        const known: ReturnType<typeof heights.get> = heights.get(height);
        if (known !== undefined) return known;
        const measured: ReturnType<typeof footing> = footing(presentation.knee, presentation.abduction, yaw, height);
        heights.set(height, measured);
        return measured;
      }
      const high = body.measure.shank;
      const legalHeight: number = readHeight(high).success ? high :
        AutoMovieEngineMath.bracketedBisection((height) => readHeight(height).success,
          0, high, AutoMovieEngineFilmTolerance.REFINEMENT, "lower");
      const distance = (height: number): number => {
        const candidate = readHeight(height);
        return candidate.success ? nearestWrist(candidate.value) : Infinity;
      };
      // Leave room for the elbow to turn after the wrist enters reach.
      const reserved = preferred - body.measure.forearmRadius;
      const nearest = legalHeight === 0 ? undefined :
        AutoMovieEngineMath.bracketedMinimum(
          distance,
          0,
          legalHeight,
          AutoMovieEngineFilmTolerance.REFINEMENT,
        );
      const onFloor = distance(0);
      if (nearest !== undefined && nearest.value < onFloor) {
        exchangeHeight =
          presentation.lean !== "range" &&
          nearest.value <= reserved &&
          onFloor > reserved
            ? AutoMovieEngineMath.bracketedCrossing({
                f: (height): number => distance(height) - reserved,
                low: 0,
                high: nearest.at,
                past: (excess): boolean => excess <= 0,
                tolerance: AutoMovieEngineFilmTolerance.REFINEMENT,
                known: { low: onFloor - reserved, high: nearest.value - reserved },
              }).high
            : nearest.at;
        const raised = readHeight(exchangeHeight);
        if (!raised.success) return raised;
        at = raised.value;
        warnings = raised.warnings;
      }
    }
    const {
      worn,
      hover,
      hovered,
      bend,
      placed,
      beside,
      rolledWrist,
      pelvisRoom,
      sideBend,
      common,
      separate,
    }: IFooting = at;
    const geometricReach: number = nearestWrist(at);
    const shallow: boolean =
      presentation.lean === "preferred" ||
      (presentation.lean === "auto" && geometricReach <= preferred);
    const reach: number = shallow ? preferred : span;
    const commonReach: boolean = common.nearest.value <= reach;
    const closest: number =
      commonReach || separate === undefined
        ? common.nearest.value
        : Math.max(separate.seated.nearest.value, separate.beside.nearest.value);
    if (closest > reach)
      return refuseHumanMotion({
        kind: "reach",
        axis: "prop",
        value: 1000 * (closest - reach),
        feasible: null,
        reason: `the footwear puts the ${hand} wrist ${closest.toFixed(3)} m from its shoulder at the closest supported lean, beyond its ${reach.toFixed(3)} m reach, ${(1000 * (closest - reach)).toFixed(1)} mm short`,
        fix: "bring the footwear's foot within the seated reach",
      });
    const seatedLean: number = (commonReach ? common : separate!.seated).fit(
      reach,
      shallow,
    );
    const besideLean: number = commonReach
      ? seatedLean
      : separate!.beside.fit(reach, shallow);
    const reachReserve: number = span - closest;
    const firstLean: number = remove ? seatedLean : besideLean;
    const lastLean: number = remove ? besideLean : seatedLean;
    const slideStart: number = remove ? pass : grip;
    const slideEnd: number = remove ? finish : pass;
    const fixedSlide: boolean = firstLean === lastLean;
    const leanChange: number = lastLean - firstLean;
    const firstBend: number = sideBend(firstLean);
    const lastBend: number = sideBend(lastLean);
    const slideRate: number = 1 / (slideEnd - slideStart);
    const raise = prepareBetween(plantFoot, remove ? worn : hovered);
    const replant = remove ? prepareBetween(hovered, plantFoot) : undefined;
    const lowering: number = up + wait;
    const lowerWorn = exchangeHeight === 0 || remove
      ? undefined
      : prepareBetween(worn, {
          point: AutoMovieEngineVector3.addScaled(
            plantFoot.point,
            UP,
            seatHeight,
          ),
          rotation: plantFoot.rotation,
        });
    // Where the foot is at a second: entering, it rises to the hover, holds it
    // while the footwear slides in under it, lowers its toes and then its
    // heel; leaving, it moves to where it wore the footwear, raises its heel
    // and then its toes, holds the hover while the footwear slides out, and
    // returns to its plant. Each phase holds from its start to the next's.
    function foot(t: number): IFootPose {
      if (t < up) return raise(t / up);
      if (replant === undefined) {
        if (t < pass) return hovered;
        if (t < midway)
          return hover(1 - share((t - pass) / (midway - pass)), 1);
        if (t < finish)
          return hover(0, 1 - share((t - midway) / (finish - midway)));
        return lowerWorn === undefined || t <= lowering
          ? worn
          : lowerWorn((t - lowering) / (total - lowering));
      }
      if (t < grip) return worn;
      if (t < midway) return hover(0, share((t - grip) / (midway - grip)));
      if (t < pass) return hover(share((t - midway) / (pass - midway)), 1);
      if (t < finish) return hovered;
      return replant((t - finish) / (total - finish));
    }
    const first: IAutoMovieMotionHumanPosture = leanedAt(
      1,
      firstLean,
      pelvisRoom,
      firstBend,
    );
    const last: IAutoMovieMotionHumanPosture = fixedSlide
      ? first
      : leanedAt(1, lastLean, pelvisRoom, lastBend);
    const seatedTrunk: IAutoMovieMotionHumanPosture = remove ? first : last;
    const wornPosture: IAutoMovieMotionHumanPosture = withFoot(
      seatedTrunk,
      worn,
      bend,
    );
    const hoveredPosture: IAutoMovieMotionHumanPosture | undefined =
      fixedSlide ? withFoot(first, hovered, bend) : undefined;
    function posture(t: number): IAutoMovieMotionHumanPosture {
      // Reach the supported lean with the hand's grip, and unwind as the
      // hand withdraws so its return clears the supporting thigh.
      const ratio: number = share(
        Math.min(t / grip, (total - t) / (total - finish)),
      );
      const at: IFootPose = foot(t);
      if (ratio !== 1)
        return withFoot(
          leanedAt(ratio, t < grip ? firstLean : lastLean, pelvisRoom, t < grip ? firstBend : lastBend),
          at,
          bend,
        );
      if (at === hovered && hoveredPosture !== undefined) return hoveredPosture;
      const trunk: IAutoMovieMotionHumanPosture =
        fixedSlide || t <= slideStart
          ? first
          : t >= slideEnd
            ? last
            : leanedAt(
                1,
                firstLean + leanChange * share((t - slideStart) * slideRate),
                pelvisRoom,
                firstBend + (lastBend - firstBend) * share((t - slideStart) * slideRate),
              );
      return at === worn && trunk === seatedTrunk
        ? wornPosture
        : withFoot(trunk, at, bend);
    }

    if (legFeasible !== undefined) {
      const keys = [...new Set([0, up, grip, midway, pass, finish, lowering, total])]
        .sort((a, b) => a - b);
      for (let i = 0; i < keys.length; ++i) {
        const time = keys[i]!;
        if (!legFeasible(posture(time))) return legRefusal(time);
        if (i > 0) {
          const middle = (keys[i - 1]! + time) / 2;
          if (!legFeasible(posture(middle))) return legRefusal(middle);
        }
      }
    }

    const value: IWardrobeFootPassage = {
      plan: {
        base: entry.base,
        end: total,
        events: [
          { name: "footRaised", time: up },
          { name: "footLowering", time: lowering },
          { name: "footDown", time: total },
        ],
        contacts,
        ...(fixedSlide
          ? { legsStill: { start: slideStart, end: slideEnd } }
          : {}),
        posture,
      },
      worn: wornPosture,
      ...(hoveredPosture === undefined ? {} : { hovered: () => hoveredPosture }),
      transition: midway,
      reachReserve,
      raised: exchangeHeight > 0,
      groundY: placed.position.y - exchangeHeight,
      placed,
      beside,
      ...(rolledWrist === undefined ? {} : { rolledWrist }),
      footprint: (): IWardrobeFootprint =>
        prepareBounds(place(readFootprint(wornPosture), placed))({
          x: 0,
          y: 0,
          z: 0,
          w: 1,
        }),
    };
    return { success: true, value, ...(warnings === undefined ? {} : { warnings }) };
  }

  function legRefusal(time?: number): ReturnType<typeof refuseHumanMotion> {
    return refuseHumanMotion({
      kind: "reach",
      axis: "prop",
      value: undefined,
      feasible: null,
      reason: `the ${side} foot cannot reach this presentation with both legs clear of their supports`,
      fix: "bring the working foot nearer the seat without crossing the supporting leg",
    }, time === undefined ? undefined : context.offset + time);
  }
}
