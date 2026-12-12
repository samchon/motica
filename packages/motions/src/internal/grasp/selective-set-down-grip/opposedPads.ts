import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanDigit,
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieGeometryError,
  IAutoMovieHumanDigitGoal,
  IAutoMovieJointPose,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMoviePhysicalShapeBox,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareFitHumanDigits,
} from "../../body-kinematics/prepareFitHumanDigits";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import type {
  IHumanColliderPlacementPlaced,
} from "../../collider-placement/IHumanColliderPlacementPlaced";
import {
  prepareHumanColliderPlacement,
} from "../../collider-placement/prepareHumanColliderPlacement";
import {
  prepareSolveHumanPinch,
} from "../../collider-placement/prepareSolveHumanPinch";
import {
  HUMAN_DIGIT_COUPLING,
} from "../../hand-kinematics/HUMAN_DIGIT_COUPLING";
import {
  prepareAlignHumanHandSurface,
} from "../../hand-kinematics/prepareAlignHumanHandSurface";
import {
  prepareOffset as humanHandPrepareOffset,
} from "../../hand-placement/human-hand/prepareOffset";
import { prepareHumanGripBones } from "../../pickup/prepareHumanGripBones";
import {
  readPrehensionAperture,
} from "../../prehension/readPrehensionAperture";
import { HUMAN_GRIP_PAD } from "../HUMAN_GRIP_PAD";
import type {
  ISelectiveSetDownGripMeasure,
} from "../ISelectiveSetDownGripMeasure";
import { SELECTIVE_SET_DOWN_CONTACT } from "../SELECTIVE_SET_DOWN_CONTACT";
import type { ICapsule } from "./ICapsule";
import type { IPinch } from "./IPinch";
import { X } from "./X";
import { Y } from "./Y";
import { Z } from "./Z";
import { joints } from "./joints";
import { prepareCapsule } from "./prepareCapsule";
import { prepareMeasured } from "./prepareMeasured";

/**
 * Fit the thumb and index pads onto the two faces of the selected box and
 * place the box on the reached capsules (see `prepareSelectiveSetDownGrip`).
 * Every opening is fitted from the zipper pinch's seed, so the opening it
 * bisects is one continuous family of poses.
 */
export function opposedPads(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  selected: IAutoMoviePhysicalShapeBox,
  flat: IAutoMoviePose,
): IAutoMovieResult<IPinch | undefined, IAutoMovieGeometryError | IAutoMovieMotionError, null> {
  const kit: IKit = prepareKit(body, side, selected);
  const admitted: ReturnType<ReturnType<typeof prepareSolveHumanPinch>> = prepareSolveHumanPinch(
    body,
    side,
  )({ type: "width", width: kit.width });
  if (!admitted.success) return admitted;
  const seed: IAutoMovieMotionHumanHand.IPinched = admitted.value;
  const first: ReturnType<typeof fitOpposed> = fitOpposed(
    kit,
    body,
    side,
    selected,
    flat,
    seed,
  );
  const warnings: (IAutoMovieGeometryError | IAutoMovieMotionError)[] = [...(admitted.warnings ?? []), ...(first.warnings ?? [])];
  if (!first.success || first.value !== undefined) return { ...first, warnings };

  // A tightly folded index can occlude the faces its distal pad reaches.
  // Anchor the index at another legal bend and fit the thumb opposite it.
  const [proximal, intermediate] = kit.indexBones;
  const bends: [number, number][] = [];
  for (const base of samples(proximal!))
    for (const middle of samples(intermediate!)) bends.push([base, middle]);
  const base: number = seed.joints[proximal!]?.[0] ?? 0;
  const middle: number = seed.joints[intermediate!]?.[0] ?? 0;
  bends.sort(
    (a, b) =>
      Math.hypot(a[0] - base, a[1] - middle) -
      Math.hypot(b[0] - base, b[1] - middle),
  );
  for (const bend of bends) {
    const fit: ReturnType<typeof fitOpposed> = fitOpposed(
      kit,
      body,
      side,
      selected,
      flat,
      seed,
      bend,
    );
    warnings.push(...(fit.warnings ?? []));
    if (!fit.success || fit.value !== undefined)
      return warnings.length === 0 ? fit : { ...fit, warnings };
  }
  return { success: true, value: undefined, ...(warnings.length === 0 ? {} : { warnings }) };

  function samples(bone: AutoMovieHumanoidBone): number[] {
    const joint = body.skeleton.bones.find((record) => record.bone === bone);
    const flexion = AutoMovieEngineKinematics.getConstraint(
      bone,
      joint?.constraint ?? null,
    )?.flexion;
    if (flexion === undefined || flexion === null) return [];
    // The coarse search initializes a fit. Admission uses the exact
    // contact and collider checks for each candidate.
    const step: number = 5;
    const lower: number = Math.ceil(flexion.min / step);
    const upper: number = Math.floor(flexion.max / step);
    return Array.from(
      { length: upper - lower + 1 },
      (_, i) => (lower + i) * step,
    );
  }
}

/**
 * The pinch's pads: the thumb's and the index's distal phalanges, whose pulp
 * may bear on the support under a pinched item (`HUMAN_GRIP_PAD`).
 */
function gripPads(
  side: AutoMovieHumanSide,
): readonly AutoMovieHumanoidBone[] {
  return [`${side}ThumbDistal`, `${side}IndexDistal`];
}

/** What the pinch's fits share: the box's width and the hand's digits. */
interface IKit {
  width: number;
  indexBones: readonly AutoMovieHumanoidBone[];
  pinchBones: readonly AutoMovieHumanoidBone[];
  pads: readonly AutoMovieHumanoidBone[];
  measured: (
    parts: readonly IHumanColliderPlacementPlaced[],
  ) => ISelectiveSetDownGripMeasure;
  placeBones: ReturnType<typeof preparePoseBones>;
  placement: ReturnType<typeof prepareHumanColliderPlacement>;
  fitDigits: ReturnType<typeof prepareFitHumanDigits>;
  facing: IAutoMovieVector3;
}

function prepareKit(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  selected: IAutoMoviePhysicalShapeBox,
): IKit {
  const gripBones: ReturnType<typeof prepareHumanGripBones> =
    prepareHumanGripBones(side);
  const indexBones: readonly AutoMovieHumanoidBone[] = gripBones("Index");
  return {
    width: 2 * selected.halfExtents.x,
    indexBones,
    pinchBones: [...gripBones("Thumb"), ...indexBones],
    pads: gripPads(side),
    measured: prepareMeasured(side),
    placeBones: preparePoseBones(body),
    placement: prepareHumanColliderPlacement(body),
    fitDigits: prepareFitHumanDigits(body),
    facing: humanHandPrepareOffset(body, side, "palm", "flat")().forward,
  };
}

function fitOpposed(
  kit: IKit,
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  selected: IAutoMoviePhysicalShapeBox,
  flat: IAutoMoviePose,
  seed: IAutoMovieMotionHumanHand.IPinched,
  bend?: readonly [number, number],
): IAutoMovieResult<IPinch | undefined, IAutoMovieGeometryError, null> {
  const {
    width,
    indexBones,
    pinchBones,
    pads,
    measured,
    placeBones,
    placement,
    fitDigits,
    facing: palmFacing,
  } = kit;
  const digits: IAutoMovieJointPose[] = joints(seed.joints).filter(
    (joint): boolean => pinchBones.includes(joint.bone),
  );
  if (bend !== undefined) {
    const flexions: readonly number[] = [
      ...bend,
      bend[1] * HUMAN_DIGIT_COUPLING,
    ];
    for (const [i, bone] of indexBones.entries())
      digits.find((joint) => joint.bone === bone)!.flexion = flexions[i]!;
  }
  const start: IAutoMoviePose = {
    ...flat,
    joints: merged(flat.joints, digits),
  };
  const startBones = placeBones(start);
  const wrist: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
    startBones[AutoMovieEngineBoneIndex[`${side}Hand`]]!,
  );
  let axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineQuaternion.rotateVector(wrist.rotation, seed.axis),
  );
  let centre: IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareCompose(
    wrist,
  )({
    position: seed.contact,
    rotation: AutoMovieEngineQuaternion.identity(),
  }).position;
  if (bend !== undefined) {
    const pad =
      body.surfaces.regions[
        side === "right" ? "indexPadRight" : "indexPadLeft"
      ];
    const bone: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
      startBones[AutoMovieEngineBoneIndex[pad.bone]]!,
    );
    axis = AutoMovieEngineQuaternion.rotateVector(bone.rotation, pad.normal);
    centre = AutoMovieEngineVector3.addScaled(
      AutoMovieEngineRigidTransform.prepareCompose(bone)({
        position: pad.point,
        rotation: AutoMovieEngineQuaternion.identity(),
      }).position,
      axis,
      width / 2,
    );
  }

  // The pads asked `opening` beyond the box's half width on either side, each
  // facing against its face's outward normal, and the distance between the
  // planes tangent to both reached capsules.
  const thumbNormal: IAutoMovieVector3 = AutoMovieEngineVector3.scale(axis, 1);
  const indexNormal: IAutoMovieVector3 = AutoMovieEngineVector3.scale(axis, -1);
  const spread: number = bend === undefined ? 1 : 2;
  function reached(opening: number): IReached {
    function on(normal: IAutoMovieVector3): IAutoMovieHumanDigitGoal {
      return {
        point: AutoMovieEngineVector3.addScaled(
          centre,
          normal,
          width / 2 + opening * spread,
        ),
        normal,
        surface: "pad",
        contact: true,
      };
    }
    const pose: IAutoMoviePose = fitDigits(start, {
      [`${side}Thumb`]: on(thumbNormal),
      ...(bend === undefined ? { [`${side}Index`]: on(indexNormal) } : {}),
    } satisfies Partial<Record<AutoMovieHumanDigit, IAutoMovieHumanDigitGoal>>);
    const capsuleOf: ReturnType<typeof prepareCapsule> = prepareCapsule(
      placement(placeBones(pose)),
    );
    const a: ICapsule = capsuleOf(`${side}ThumbDistal`);
    const b: ICapsule = capsuleOf(`${side}IndexDistal`);
    const between: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      a.centre,
      b.centre,
    );
    // The one direction square to both capsule axes; parallel axes leave the
    // line between the capsules, square to them.
    let normal: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
      a.axis,
      b.axis,
    );
    if (AutoMovieEngineVector3.length(normal) < PARALLEL)
      normal = AutoMovieEngineVector3.addScaled(
        between,
        a.axis,
        -AutoMovieEngineVector3.dot(between, a.axis),
      );
    normal = AutoMovieEngineVector3.normalize(normal);
    if (AutoMovieEngineVector3.dot(normal, between) < 0)
      normal = AutoMovieEngineVector3.scale(normal, -1);
    const upper: number =
      AutoMovieEngineVector3.dot(normal, a.centre) - a.radius;
    const lower: number =
      AutoMovieEngineVector3.dot(normal, b.centre) + b.radius;
    return { pose, normal, upper, lower, a, b };
  }

  // The opening from the pads closed on the pinch's centre to the peak
  // aperture for the width, bisected for planes the box's width apart plus
  // half the contact tolerance; both pads move with the opening, so the planes'
  // distance changes about twice as fast, and an opening resolved to half the
  // tolerance leaves each pad within it of its face.
  const goal: number = width + SELECTIVE_SET_DOWN_CONTACT;
  const closedOpening: number = -width / 2;
  const peakOpening: number = (readPrehensionAperture(width) - width) / 2;
  if (
    gapOf(reached(closedOpening)) >= goal ||
    gapOf(reached(peakOpening)) < goal
  )
    return { success: true, value: undefined };
  const pinched: IReached = reached(
    AutoMovieEngineMath.bracketedBisection(
      (opening: number): boolean => gapOf(reached(opening)) < goal,
      closedOpening,
      peakOpening,
      SELECTIVE_SET_DOWN_CONTACT / 2,
    ),
  );
  const apart: number = gapOf(pinched);
  if (apart < width || apart > width + 2 * SELECTIVE_SET_DOWN_CONTACT)
    return { success: true, value: undefined };

  // The box's faces on the two tangent planes, equally inside the tolerance,
  // centred between the two capsules, its depth axis along the palm's
  // forward direction.
  const level: number = (pinched.upper + pinched.lower) / 2;
  const mid: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
    pinched.a.centre,
    pinched.b.centre,
  )(0.5);
  const origin: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
    mid,
    pinched.normal,
    level - AutoMovieEngineVector3.dot(pinched.normal, mid),
  );
  const facing: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    wrist.rotation,
    palmFacing,
  );
  const forward: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.addScaled(
      facing,
      pinched.normal,
      -AutoMovieEngineVector3.dot(facing, pinched.normal),
    ),
  );
  const rotation: IAutoMovieQuaternion = prepareAlignHumanHandSurface({
    normal: X,
    forward: Z,
  })({ normal: pinched.normal, forward });
  const posed: IAutoMovieResolvedBones = placeBones(pinched.pose);
  const pinchedParts: readonly IHumanColliderPlacementPlaced[] =
    placement(posed);
  const capsuleOf: ReturnType<typeof prepareCapsule> =
    prepareCapsule(pinchedParts);
  const measure: ISelectiveSetDownGripMeasure =
    measured(pinchedParts);
  // The flexed index's middle phalanx angles toward the face its pad lies
  // on, so the box slides along the face toward the fingertips by the least
  // distance that clears every other part of the hand, bisected within the
  // face's own half width that way, where the pads still bear on it.
  const index: IAutoMovieVector3 = capsuleOf(`${side}IndexIntermediate`).centre;
  const toward: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    pinched.b.centre,
    index,
  );
  const distal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.addScaled(
      toward,
      pinched.normal,
      -AutoMovieEngineVector3.dot(toward, pinched.normal),
    ),
  );
  const reach: number =
    Math.abs(
      AutoMovieEngineVector3.dot(
        distal,
        AutoMovieEngineQuaternion.rotateVector(rotation, Y),
      ),
    ) *
      selected.halfExtents.y +
    Math.abs(
      AutoMovieEngineVector3.dot(
        distal,
        AutoMovieEngineQuaternion.rotateVector(rotation, Z),
      ),
    ) *
      selected.halfExtents.z;
  const inSelected: ReturnType<typeof AutoMovieEngineRigidTransform.prepareParent> =
    AutoMovieEngineRigidTransform.prepareParent(selected.transform);
  function placed(slide: number): IAutoMovieRigidTransform {
    return inSelected({
      position: AutoMovieEngineVector3.addScaled(origin, distal, slide),
      rotation,
    });
  }
  function touching(slide: number): boolean {
    return !measure.clear(selected, placed(slide));
  }
  let cleared: number = 0;
  if (touching(0)) {
    if (touching(reach)) return { success: true, value: undefined };
    cleared = AutoMovieEngineMath.bracketedBisection(
      touching,
      0,
      reach,
      SELECTIVE_SET_DOWN_CONTACT / 2,
    );
  }
  // The pinched item rests on a support under one of its faces until it is
  // lifted: the face the fingertips point at, of the four around the pinch's
  // axis (the one whose outward normal lies most along `distal`), so a spin
  // of the pinch about that axis can set the item flat on it. The pinch's
  // digits stay behind that face's plane: the box slides on toward the
  // fingertips by the least distance that leaves every phalanx of the thumb
  // and index the contact tolerance behind it, the pads bearing on the faces'
  // upper part as a fingertip pinch takes a small item off a table, the pads'
  // pulp alone pressing the support (a grasp whose digits pass into the
  // support is no grasp: Miller and Allen 2004, IEEE Robot. Autom. Mag.
  // 11(4):110).
  const resting: { normal: IAutoMovieVector3; extent: number } = [
    { axis: Y, extent: selected.halfExtents.y },
    { axis: Z, extent: selected.halfExtents.z },
  ]
    .flatMap((face): { normal: IAutoMovieVector3; extent: number }[] => {
      const out: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        rotation,
        face.axis,
      );
      return [
        { normal: out, extent: face.extent },
        { normal: AutoMovieEngineVector3.scale(out, -1), extent: face.extent },
      ];
    })
    .reduce((a, b) =>
      AutoMovieEngineVector3.dot(b.normal, distal) >
      AutoMovieEngineVector3.dot(a.normal, distal)
        ? b
        : a,
    );
  // Each phalanx's reach past the face's plane it must keep: the contact
  // tolerance behind it, but the pads (the distal phalanges), which bear on
  // the support as the item is taken off it, may sink into it by the pulp's
  // own yield (`gripPads`, `HUMAN_GRIP_PAD`).
  const ahead: number = Math.max(
    ...pinchBones.map((bone: AutoMovieHumanoidBone): number => {
      const phalanx: ICapsule = capsuleOf(bone);
      return (
        AutoMovieEngineVector3.dot(phalanx.centre, resting.normal) +
        Math.abs(AutoMovieEngineVector3.dot(phalanx.axis, resting.normal)) *
          phalanx.halfLength +
        phalanx.radius +
        (pads.includes(bone)
          ? -HUMAN_GRIP_PAD
          : SELECTIVE_SET_DOWN_CONTACT)
      );
    }),
  );
  // The face's plane moves along its normal by the slide's share along it.
  const supported: number =
    (ahead -
      AutoMovieEngineVector3.dot(origin, resting.normal) -
      resting.extent) /
    AutoMovieEngineVector3.dot(distal, resting.normal);
  const slide: number = Math.max(cleared, supported);
  if (slide > reach || touching(slide)) return { success: true, value: undefined };
  const frame: IAutoMovieRigidTransform = placed(slide);
  const contact: ReturnType<ISelectiveSetDownGripMeasure["selected"]> = measure.selected(selected, frame);
  return contact.success
    ? { ...contact, value: contact.value ? { pose: pinched.pose, frame } : undefined }
    : contact;
}

/** One opening of the pinch: its pose, the tangent planes and the capsules. */
interface IReached {
  pose: IAutoMoviePose;
  normal: IAutoMovieVector3;
  upper: number;
  lower: number;
  a: ICapsule;
  b: ICapsule;
}

function gapOf(reached: IReached): number {
  return reached.upper - reached.lower;
}

/** Capsule axes closer to parallel than this sine share no unique square. */
const PARALLEL: number = 1e-9;

/** A pose's joints with later entries replacing earlier ones bone by bone. */
function merged(
  base: readonly IAutoMovieJointPose[],
  over: readonly IAutoMovieJointPose[],
): IAutoMovieJointPose[] {
  const last = (joint: IAutoMovieJointPose): IAutoMovieJointPose =>
    [...over]
      .reverse()
      .find(
        (later: IAutoMovieJointPose): boolean => later.bone === joint.bone,
      ) ?? joint;
  return [
    ...base.map(last),
    ...over.filter(
      (joint: IAutoMovieJointPose, at: number): boolean =>
        !base.some((kept) => kept.bone === joint.bone) &&
        !over
          .slice(at + 1)
          .some(
            (later: IAutoMovieJointPose): boolean => later.bone === joint.bone,
          ),
    ),
  ];
}
