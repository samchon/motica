import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineHumanoidJointAxes,
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineKinematicsChains,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanDigit,
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieCurlChainUntilContact,
  IAutoMovieGeometryError,
  IAutoMovieMotionError,
  IAutoMovieHumanDigitGoal,
  IAutoMovieHumanLimbGoalAxisRange,
  IAutoMovieJointPose,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMoviePhysicalShapeBox,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  searchHumanArmPlannedAxis,
} from "../arm-pose-planning/searchHumanArmPlannedAxis";
import {
  prepareFitHumanDigits,
} from "../body-kinematics/prepareFitHumanDigits";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import type {
  IHumanColliderPlacementPlaced,
} from "../collider-placement/IHumanColliderPlacementPlaced";
import {
  prepareHumanColliderPlacement,
} from "../collider-placement/prepareHumanColliderPlacement";
import {
  prepareHumanCollidersPlaced,
} from "../collider-placement/prepareHumanCollidersPlaced";
import {
  prepareAlignHumanHandSurface,
} from "../hand-kinematics/prepareAlignHumanHandSurface";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import {
  prepareOffset as humanHandPrepareOffset,
} from "../hand-placement/human-hand/prepareOffset";
import { prepareHumanGripBones } from "../pickup/prepareHumanGripBones";
import type { ISelectiveSetDownGrip } from "./ISelectiveSetDownGrip";
import type {
  ISelectiveSetDownGripMeasure,
} from "./ISelectiveSetDownGripMeasure";
import { SELECTIVE_SET_DOWN_CONTACT } from "./SELECTIVE_SET_DOWN_CONTACT";
import { bisectGripExterior } from "./bisectGripExterior";
import {
  findSelectiveSetDownPalmContact,
} from "./findSelectiveSetDownPalmContact";
import { prepareHumanGripChain } from "./prepareHumanGripChain";
import {
  prepareSelectiveSetDownGripMeasure,
} from "./prepareSelectiveSetDownGripMeasure";
import type { IPinch } from "./selective-set-down-grip/IPinch";
import { X } from "./selective-set-down-grip/X";
import { Y } from "./selective-set-down-grip/Y";
import { angles } from "./selective-set-down-grip/angles";
import { joints } from "./selective-set-down-grip/joints";
import { opposedPads } from "./selective-set-down-grip/opposedPads";
import { prepareCapsule } from "./selective-set-down-grip/prepareCapsule";

/**
 * One hand's two-item grip on the neutral wrist: an opposed thumb and index
 * pad pinch on the selected box, and the retained box stored on the ulnar side,
 * held against the palm by the ring and little fingers (in-hand
 * manipulation with stabilization: Exner 1992, "In-hand manipulation skills",
 * in Case-Smith and Pehoski, Development of Hand Skills in the Child, AOTA,
 * where the ulnar digits keep an object stored in the hand while the radial
 * digits work another).
 *
 * Every digit contact is the digit's pad, its surface region as the body
 * defines it, fitted by the digit fit (`HumanDigitFit`); the pad lies on the
 * phalanx's collider, so what the fit lays on a face is what the contact
 * measure (`measure`) reads touching it.
 *
 * The pinch is pad to pad (Napier 1956, J. Bone Joint Surg. 38-B:902, the
 * precision grip; Cutkosky 1989, IEEE Trans. Robot. Autom. 5:269): each pad is
 * fitted onto its face across the pinch's axis (`solveHumanPinch`),
 * and the box is then placed on the distal capsules as they were reached: its
 * faces on the two planes tangent to both capsules, whose normal is the one
 * direction square to both capsule axes, centred between the capsules, then
 * slid along the faces toward the fingertips past the rest of the hand and,
 * since it rests on a support until lifted, until the thumb and index stand
 * behind its face toward the fingertips. The pads open from closed to the
 * peak aperture for the width
 * (`HumanPrehension.aperture`), bisected until those planes lie the box's width
 * apart within the contact tolerance.
 *
 * The retained box lies against the palm in the distal palm at the ring and
 * little fingers' bases, its far face square to the palm. The ring pad is
 * fitted onto that face's half on its own side and lifted off it by the least
 * opening at which its distal phalanx clears the box, bisected as the pinch's
 * opening is, so it touches the face and passes into nothing: the palm and the
 * ring pad on opposed faces hold the box (`measure`'s `retained`). The little
 * and middle fingers curl until each touches what it meets or its range ends,
 * tucked, passing into nothing.
 */
export function prepareSelectiveSetDownGrip(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  selected: IAutoMoviePhysicalShapeBox,
  retained: IAutoMoviePhysicalShapeBox,
): IAutoMovieResult<ISelectiveSetDownGrip | undefined, IAutoMovieGeometryError | IAutoMovieMotionError, null> {
  const wristName: AutoMovieHumanoidBone = `${side}Hand`;
  const neutral: IAutoMoviePose = {
    skeleton: body.skeleton.id,
    root: null,
    joints: [],
  };
  const placeBones: ReturnType<typeof preparePoseBones> =
    preparePoseBones(body);
  const rest: IAutoMovieResolvedBones = placeBones(neutral);
  const placement: ReturnType<typeof prepareHumanColliderPlacement> =
    prepareHumanColliderPlacement(body);
  const restParts: readonly IHumanColliderPlacementPlaced[] = placement(rest);
  const fitDigits: ReturnType<typeof prepareFitHumanDigits> =
    prepareFitHumanDigits(body);
  const gripBones: ReturnType<typeof prepareHumanGripBones> =
    prepareHumanGripBones(side);
  const gripChain: ReturnType<typeof prepareHumanGripChain> =
    prepareHumanGripChain(body, side);
  const measureOf: ReturnType<typeof prepareSelectiveSetDownGripMeasure> =
    prepareSelectiveSetDownGripMeasure(body, side);
  const wrist: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
    rest[AutoMovieEngineBoneIndex[wristName]]!,
  );
  const flat: IAutoMoviePose = {
    ...neutral,
    joints: joints(HumanHandShape(side, "flat")),
  };
  const opposed: ReturnType<typeof opposedPads> = opposedPads(body, side, selected, flat);
  if (!opposed.success || opposed.value === undefined)
    return opposed.success ? { ...opposed, value: undefined } : opposed;
  const pinch: IPinch = opposed.value;
  const warnings: (IAutoMovieGeometryError | IAutoMovieMotionError)[] = [...(opposed.warnings ?? [])];
  const pinchedPose: IAutoMoviePose = pinch.pose;
  // While the pinch works alone, the fingers that do not pinch tuck out of its
  // way into the fist, as a tip pinch keeps them: only the thumb and the index
  // take part (Feix et al. 2016, IEEE Trans. Hum.-Mach. Syst. 46(1):66, the
  // tip pinch's two virtual fingers; `HUMAN_GRIP_TUCKED`). Each curls to its own
  // range's end, so none reaches down toward the pinched item and the support
  // under it; where that fist would pass into the item, each curls only until
  // it meets it.
  const tuckChains: IAutoMovieCurlChainUntilContact.IChain[] = [
    gripChain("Middle"),
    gripChain("Ring"),
    gripChain("Little"),
  ];
  const curlTucked: ReturnType<
    typeof AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact
  > = AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact({
    skeleton: body.skeleton,
    chains: tuckChains,
    topology: body.topology,
    resolution: body.poseResolution,
    jointAxes: AutoMovieEngineHumanoidJointAxes,
    restFrames: AutoMovieEngineHumanoidRestFrame,
  });
  function tuck(
    colliders: IAutoMovieCurlChainUntilContact.ICollider[],
  ): IAutoMovieCurlChainUntilContact.IResult {
    return curlTucked(pinch.pose, colliders);
  }
  const fist: IAutoMovieCurlChainUntilContact.IResult = tuck([]);
  const tucked: IAutoMovieCurlChainUntilContact.IResult = measureOf(
    placeBones(fist.pose),
  ).clear(selected, pinch.frame)
    ? fist
    : tuck([{ frame: pinch.frame, shape: selected }]);
  const ulnarBones: readonly AutoMovieHumanoidBone[] = [
    ...gripBones("Middle"),
    ...gripBones("Ring"),
    ...gripBones("Little"),
  ];

  const palmPart: IHumanColliderPlacementPlaced | undefined = restParts.find(
    (p): boolean => p.bone === wristName,
  );
  if (palmPart === undefined)
    return { success: true, value: undefined, ...(warnings.length === 0 ? {} : { warnings }) };
  const palmBody: IHumanColliderPlacementPlaced = palmPart;
  const palm: IAutoMovieMotionHumanHand.IFrame = humanHandPrepareOffset(
    body,
    side,
    "palm",
    "flat",
  )();
  const inWrist: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
    AutoMovieEngineRigidTransform.prepareRelative(wrist);
  function base(digit: "Index" | "Ring" | "Little"): IAutoMovieVector3 {
    return inWrist(
      AutoMovieEngineRigidTransform.bone(
        rest[AutoMovieEngineBoneIndex[gripBones(digit)[0]!]]!,
      ),
    ).position;
  }
  // The little finger and the middle curl into the fist until each touches the
  // stored item or its range ends, tucked.
  const curlChains: IAutoMovieCurlChainUntilContact.IChain[] = [
    gripChain("Middle"),
    gripChain("Little"),
  ];
  // The distal palm at the ring and little fingers' bases, between them.
  const bases: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
    base("Ring"),
    base("Little"),
  )(0.5);
  // Across the palm toward the thumb: from the little finger's base to the
  // index finger's, square to the palm.
  const toIndex: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    base("Index"),
    base("Little"),
  );
  const radial: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.addScaled(
      toIndex,
      palm.normal,
      -AutoMovieEngineVector3.dot(toIndex, palm.normal),
    ),
  );
  // The palm and the ulnar pads take opposed side faces, and the box's own up
  // points across the palm toward the thumb: resting on the table at closure,
  // the box leaves the pinched one above it on the hand's radial side.
  const retainedRotation: IAutoMovieRigidTransform["rotation"] =
    prepareAlignHumanHandSurface({ normal: X, forward: Y })({
      normal: palm.normal,
      forward: radial,
    });
  const ringBones: readonly AutoMovieHumanoidBone[] = gripBones("Ring").filter(
    (
      value: AutoMovieHumanoidBone,
      at: number,
      list: readonly AutoMovieHumanoidBone[],
    ): boolean => list.indexOf(value) === at,
  );
  const ringPose = preparePoseBones(body, ringBones);
  // Each ring segment's pair distance to the stored item, bound once here
  // and read at every opening the ring search tries.
  const ringPlacement = prepareHumanCollidersPlaced(
    body,
    ringBones,
    (segment) =>
      segment.shapes.map((shape) =>
        AutoMovieEnginePhysics.preparePhysicalShapePairDistance(shape, retained),
      ),
  );
  const ringThickness: number =
    2 * prepareCapsule(restParts)(`${side}RingDistal`).radius;
  // The stored item's depth along the palm, a share from the palm's centre (0)
  // to the bases (1): the bases first, the distal palm the item is stored in
  // (Exner 1992), then toward the centre, coarse to fine nearest the bases
  // first (`searchHumanArmPlannedAxis`, the planner's own search), the
  // grip's own contacts (`measure`) the only judge; a finger shorter or
  // thinner than another reaches the item only nearer the palm's centre.
  const alongPalm: ReturnType<typeof AutoMovieEngineVector3.prepareLerp> =
    AutoMovieEngineVector3.prepareLerp(palm.point, bases);
  const atWrist: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> =
    AutoMovieEngineRigidTransform.prepareCompose(wrist);
  const inRetained: ReturnType<typeof AutoMovieEngineRigidTransform.prepareParent> =
    AutoMovieEngineRigidTransform.prepareParent(retained.transform);
  // The little finger and the middle curl into the fist until each touches the
  // stored item or its range ends, tucked; they do not reach toward the
  // pinched item, whose support lies below the pads (`measure` refuses a curl
  // that passes into either item).
  const curlStored: ReturnType<
    typeof AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact
  > = AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact({
    skeleton: body.skeleton,
    chains: curlChains,
    topology: body.topology,
    resolution: body.poseResolution,
    jointAxes: AutoMovieEngineHumanoidJointAxes,
    restFrames: AutoMovieEngineHumanoidRestFrame,
  });
  function storedAt(
    depth: number,
    acrossPalm: number,
  ): IAutoMovieResult<ISelectiveSetDownGrip | undefined, IAutoMovieGeometryError | IAutoMovieMotionError, null> {
    const stored: IAutoMovieVector3 = alongPalm(depth);
    const pocket: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      stored,
      radial,
      acrossPalm,
    );
    const withPalm: IAutoMovieRigidTransform | undefined = findSelectiveSetDownPalmContact(
      atWrist(inRetained({ position: pocket, rotation: retainedRotation })),
      AutoMovieEngineQuaternion.rotateVector(wrist.rotation, palm.normal),
      retained,
      palmBody,
      body.measure.hand,
    );
    if (withPalm === undefined) return { success: true, value: undefined };
    const box: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareCompose(withPalm)(
        retained.transform,
      );
    const out: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      box.rotation,
      X,
    );
    const across: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      box.rotation,
      Y,
    );
    const face: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      box.position,
      out,
      retained.halfExtents.x,
    );
    // The ring pad on the middle of the far face's half toward the thumb, its
    // own side. Find the exterior of the ring's solid at that face. The
    // nominal target can leave it short of the face, and an intermediate
    // phalanx can meet the box before the distal one.
    const spot: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      face,
      across,
      retained.halfExtents.y / 2,
    );
    function laid(opening: number): IAutoMoviePose {
      return fitDigits(pinchedPose, {
        [`${side}Ring`]: {
          point: AutoMovieEngineVector3.addScaled(spot, out, opening),
          normal: out,
          surface: "pad",
          contact: true,
        },
      } satisfies Partial<
        Record<AutoMovieHumanDigit, IAutoMovieHumanDigitGoal>
      >);
    }
    function sunk(opening: number): boolean {
      return ringPlacement(ringPose(laid(opening))).some(
        (part): boolean =>
          Math.min(
            ...part.prepared.map((pair): number => pair(part.pose, withPalm!)),
          ) < 0,
      );
    }
    if (sunk(ringThickness)) return { success: true, value: undefined };
    const held: IAutoMoviePose = laid(
      sunk(-ringThickness)
        ? bisectGripExterior(sunk, -ringThickness, ringThickness)
        : -ringThickness,
    );
    const closed: IAutoMovieCurlChainUntilContact.IResult = curlStored(held, [
      { frame: withPalm, shape: retained },
    ]);
    const measure: ISelectiveSetDownGripMeasure = measureOf(
      placeBones(closed.pose),
    );
    const pinching: ReturnType<ISelectiveSetDownGripMeasure["selected"]> = measure.selected(selected, pinch.frame);
    if (!pinching.success) return pinching;
    warnings.push(...(pinching.warnings ?? []));
    if (!pinching.value) return { success: true, value: undefined };
    const holding: ReturnType<ISelectiveSetDownGripMeasure["retained"]> = measure.retained(retained, withPalm);
    if (!holding.success) return holding;
    warnings.push(...(holding.warnings ?? []));
    if (
      !holding.value ||
      !measure.clear(selected, pinch.frame) ||
      !measure.clear(retained, withPalm) ||
      AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
        selected,
        retained,
      )(pinch.frame, withPalm) <= SELECTIVE_SET_DOWN_CONTACT
    )
      return { success: true, value: undefined };
    const value: ISelectiveSetDownGrip = {
      selected: inWrist(pinch.frame),
      retained: inWrist(withPalm),
      joints: angles(closed.pose.joints),
      tucked: angles(
        tucked.pose.joints.filter((joint: IAutoMovieJointPose): boolean =>
          ulnarBones.includes(joint.bone),
        ),
      ),
    };
    return { success: true, value };
  }
  function gripAt(
    depth: number,
  ): ReturnType<typeof storedAt> | undefined {
    // Prefer the centre line, then move across the palm up to the box's
      // width. A candidate must still touch the palm and the ring pad.
    for (const share of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2]) {
      const candidate: ReturnType<typeof storedAt> = storedAt(depth, share * retained.halfExtents.y);
      if (!candidate.success || candidate.value !== undefined) return candidate;
    }
    return undefined;
  }
  const depth: IAutoMovieHumanLimbGoalAxisRange = {
    from: 1,
    to: 0,
    resolution:
      SELECTIVE_SET_DOWN_CONTACT /
      AutoMovieEngineVector3.distance(palm.point, bases),
    unit: "share",
  };
  const found: ReturnType<typeof gripAt> = gripAt(depth.from) ?? searchHumanArmPlannedAxis(depth, gripAt).trial;
  warnings.push(...(found?.warnings ?? []));
  const result: ReturnType<typeof storedAt> = found ?? { success: true, value: undefined };
  return warnings.length === 0 ? result : { ...result, warnings };
}
