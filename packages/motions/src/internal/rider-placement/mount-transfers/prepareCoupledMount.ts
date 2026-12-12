import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineDefaultJointAxes,
  AutoMovieEngineHumanoidJointAxes,
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionJointProjection,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieJointPose,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePhysicalShape,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_BODY_FIT_REQUIRED_TOLERANCE } from "../../body-fit/HUMAN_BODY_FIT_REQUIRED_TOLERANCE";
import { prepareHumanBodyFitExterior } from "../../body-fit/exterior/prepareHumanBodyFitExterior";
import { prepareHumanBodyFitFit } from "../../body-fit/prepareHumanBodyFitFit";
import { HUMAN_FIT_VARIABLES_BODY } from "../../body-fit/variables/HUMAN_FIT_VARIABLES_BODY";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { readHumanBone } from "../../body-kinematics/readHumanBone";
import { prepareHumanColliderPlacement } from "../../collider-placement/prepareHumanColliderPlacement";
import { FORWARD } from "../../reference-frames/FORWARD";
import { LEFT } from "../../reference-frames/LEFT";
import type { IPrepareCoupledMountResult } from "./IPrepareCoupledMountResult";
import type { IPrepareMountMaterialSeatContext } from "./IPrepareMountMaterialSeatContext";
import type { ITread } from "./ITread";
import { PREPARE_COUPLED_MOUNT_PRECISION } from "./PREPARE_COUPLED_MOUNT_PRECISION";
import { admitted } from "./admitted";
import { admittedFit } from "./admittedFit";
import { legOverlap } from "./legOverlap";
import { mountFootrestError } from "./mountFootrestError";
import { prepareAnkle } from "./prepareAnkle";
import { prepareHumanMountPushKnee } from "./prepareHumanMountPushKnee";
import { resolvedJoints } from "./resolvedJoints";
import { supportedReach } from "./supportedReach";
import { supports } from "./supports";
import { tread } from "./tread";

/**
 * Solve the terminal mounted key in the actual seat and tread frames. The
 * pelvis bears on the deck's actual surface. The leg chains share that pelvis
 * and the tread frames. Verify the finite bearing features before publishing
 * any support and carry their actual anchors into the next action.
 * Parameter body: The measured rider.
 * Parameter support: The named material prepared for this mount.
 * Parameter preferred: The original settled posture, with the admitted seat root.
 * Returns: The seated key or the constraint that prevented its admission.
 */
export function prepareCoupledMount(
  body: IAutoMovieMotionHumanBody,
  support: IPrepareMountMaterialSeatContext,
  preferred: IAutoMovieMotionHumanPosture,
): IPrepareCoupledMountResult {
  const resolve = prepareResolveHumanPosture(body);
  const source: IAutoMoviePose = resolve({
    ...preferred,
    limbs: {},
  }).pose;
  const left: ITread | undefined = tread(body, support, source, "left");
  const right: ITread | undefined = tread(body, support, source, "right");
  if (left === undefined || right === undefined) {
    const errors: IAutoMovieMotionError[] = [];
    if (left === undefined)
      errors.push(mountFootrestError(support, "the left tread has no bearing foothold", "left"));
    if (right === undefined)
      errors.push(mountFootrestError(support, "the right tread has no bearing foothold", "right"));
    return { success: false, value: null, errors };
  }

  const seatSocket = body.surfaces.sockets.seat;
  const treads = [left, right];
  const hips = preparePoseBones(
    body,
    // The anchor's bone joins the side's hip and foot unless it is one of them.
    // The two treads' lists may name one bone twice (both anchors on a bone
    // above the legs): the demand takes each row once
    // (`preparePoseBoneDemand`), so the resolved bones are those of the
    // list that was deduped over both treads.
    treads.flatMap<AutoMovieHumanoidBone>(({ side, candidate }) => {
      const upper: AutoMovieHumanoidBone =
        side === "left" ? "leftUpperLeg" : "rightUpperLeg";
      const foot: AutoMovieHumanoidBone =
        side === "left" ? "leftFoot" : "rightFoot";
      const bone: AutoMovieHumanoidBone = candidate.anchor.bone;
      return bone === upper || bone === foot
        ? [upper, foot]
        : [upper, foot, bone];
    }),
  )(source);
  const errors: IAutoMovieMotionError[] = [];
  for (const { side, candidate } of treads) {
    const hip: number = side === "left" ? AutoMovieEngineBoneIndex.leftUpperLeg : AutoMovieEngineBoneIndex.rightUpperLeg;
    const foot: number = side === "left" ? AutoMovieEngineBoneIndex.leftFoot : AutoMovieEngineBoneIndex.rightFoot;
    if (hips[hip] === undefined || hips[foot] === undefined || hips[AutoMovieEngineBoneIndex[candidate.anchor.bone]] === undefined)
      errors.push(mountFootrestError(support, "the " + side + " tread requires a resolved hip, foot and bearing point", side));
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const anchors: ReturnType<typeof prepareAnkle>[] = treads.map((tread: ITread): ReturnType<typeof prepareAnkle> => prepareAnkle(tread, hips));
  const targets = treads.map<IAutoMovieMotionHumanBodyFitTypes.ITarget>(
    ({ frame, candidate }) => ({
      bone: candidate.anchor.bone,
      point: candidate.anchor.point,
      frame,
      goal: {
        ...candidate.anchor.material,
        y: candidate.anchor.material.y + HUMAN_BODY_FIT_REQUIRED_TOLERANCE / 2,
      },
      required: true,
    }),
  );
  const advance = supportedReach(body, support, anchors, hips);
  const root = AutoMovieEngineVector3.add(preferred.root, advance);
  const limbs: IAutoMovieMotionHumanPosture["limbs"] = {};
  const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    support.seat.frame.rotation, FORWARD,
  );
  const flexions: (() => void)[] = [];
  const forwardLimbs: IAutoMovieMotionHumanPosture["limbs"] = {};
  const kneeAt: ReturnType<typeof prepareHumanMountPushKnee> =
    prepareHumanMountPushKnee(body);
  for (const { side, ankle, frame } of anchors) {
    const hip: IAutoMovieResolvedBone =
      hips[
        side === "left"
          ? AutoMovieEngineBoneIndex.leftUpperLeg
          : AutoMovieEngineBoneIndex.rightUpperLeg
      ]!;
    const joint = AutoMovieEngineVector3.add(hip.worldPosition, advance);
    const across: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      support.seat.frame.rotation,
      LEFT,
    );
    const outward: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      across,
      AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(
          frame.position,
          support.seat.frame.position,
        ),
        across,
      ),
    );
    // Project the side direction into the plane of the reachable knee circle.
    // Its outermost point gives the knee pole of the existing two-link fit.
    const bend: IAutoMovieVector3 | null = kneeAt(
      joint,
      ankle.position,
      AutoMovieEngineVector3.add(joint, outward),
    );
    if (bend === null) {
      errors.push(mountFootrestError(support, `the ${side} leg has no knee plane at its tread`, side));
      continue;
    }
    if (side === "left") limbs.leftLeg = { point: ankle.position, bend };
    else limbs.rightLeg = { point: ankle.position, bend };
    // A knee turned entirely out can bind the hip or ankle before the
    // sole reaches the iron. Keep the same reach circle and bisect the
    // outward and forward poles for a flexed riding stance.
    flexions.push((): void => {
      const pole: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        outward, AutoMovieEngineVector3.scale(forward, AutoMovieEngineVector3.length(outward)),
      );
      const diagonal: IAutoMovieVector3 | null = kneeAt(
        joint, ankle.position, AutoMovieEngineVector3.add(joint, pole),
      );
      forwardLimbs[side === "left" ? "leftLeg" : "rightLeg"] = {
        point: ankle.position, bend: diagonal ?? bend,
      };
    });
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const placed: IAutoMoviePose = resolve({ ...preferred, root, limbs }).pose;
  const unseeded: IAutoMovieMotionHumanPosture = resolvedJoints(
    { ...preferred, root },
    placed,
  );
  const readShins: ReturnType<typeof preparePoseBones> =
    preparePoseBones(body, ["leftLowerLeg", "rightLowerLeg"]);
  type LevelFoot = (bones: IAutoMovieResolvedBones, joints: IAutoMovieMotionHumanPosture["joints"]) => void;
  const level: LevelFoot[] = [];
  for (const { side, ankle } of anchors) {
    const lowerBone: AutoMovieHumanoidBone =
      side === "left" ? "leftLowerLeg" : "rightLowerLeg";
    const footBone: AutoMovieHumanoidBone =
      side === "left" ? "leftFoot" : "rightFoot";
    const def: IAutoMovieBone | undefined = readHumanBone(body, footBone);
    if (def === undefined) continue;
    const rest: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(def.rest.rotation);
    const project: ReturnType<typeof AutoMovieEngineMotionJointProjection.prepare> =
      AutoMovieEngineMotionJointProjection.prepare({
        domain: {
          bone: footBone,
          constraint: AutoMovieEngineKinematics.getConstraint(
            footBone,
            def.constraint ?? null,
          ),
        },
        basis: AutoMovieEngineKinematics.normalizeJointAxes(
          def.axes ??
            AutoMovieEngineHumanoidJointAxes[footBone] ??
            AutoMovieEngineDefaultJointAxes,
          "jointToQuaternion axes",
        ),
        frame: AutoMovieEngineHumanoidRestFrame[footBone],
        clamp: AutoMovieEngineKinematics.prepareClampJointToSkeletonOf(
          footBone,
          body.skeleton,
        ),
      });
    level.push((bones: IAutoMovieResolvedBones, joints: IAutoMovieMotionHumanPosture["joints"]): void => {
      const lower: IAutoMovieResolvedBone | undefined = bones[AutoMovieEngineBoneIndex[lowerBone]];
      if (lower === undefined) return;
      const local: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(
          rest,
          AutoMovieEngineQuaternion.multiply(
            AutoMovieEngineQuaternion.inverse(lower.worldRotation),
            ankle.rotation,
          ),
        ),
      );
      const projected: IAutoMovieJointPose = project(local);
      joints[footBone] = [
        projected.flexion ?? 0,
        projected.abduction ?? 0,
        projected.twist ?? 0,
      ];
    });
  }
  // Seed only the ankles toward the tread orientation, keeping the knee swivel.
  function levelFeet(
    posture: IAutoMovieMotionHumanPosture,
    pose: IAutoMoviePose,
  ): IAutoMovieMotionHumanPosture {
    const joints: IAutoMovieMotionHumanPosture["joints"] = { ...posture.joints };
    const shins: IAutoMovieResolvedBones = readShins(pose);
    for (const apply of level) apply(shins, joints);
    return { ...posture, joints };
  }
  const start: IAutoMovieMotionHumanPosture = levelFeet(unseeded, placed);
  const legs: readonly AutoMovieHumanoidBone[] = [
    "leftUpperLeg",
    "leftLowerLeg",
    "rightUpperLeg",
    "rightLowerLeg",
    "leftFoot",
    "leftToes",
    "rightFoot",
    "rightToes",
  ];
  const exterior: IAutoMovieMotionHumanColliders.IExternal[] =
    support.shapes.map((shape: IAutoMoviePhysicalShape) => ({
      subject: support.subject,
      part: shape.id,
      pose: support.frame,
      shapes: [shape],
    }));
  // Keep each whole tread as an obstacle. Only its top layer can hold a foot.
  const treadSurfaces = treads.map(({ frame, plate }) => {
    const { min, max } = plate.bounds;
    const depth = Math.min(max.y - min.y, PREPARE_COUPLED_MOUNT_PRECISION);
    return {
      subject: support.subject,
      part: `${plate.shape.id}:bearing`,
      pose: frame,
      shapes: [
        {
          ...plate.shape,
          transform: {
            position: { x: 0, y: max.y - depth / 2, z: 0 },
            rotation: AutoMovieEngineQuaternion.identity(),
          },
          halfExtents: {
            x: (max.x - min.x) / 2,
            y: depth / 2,
            z: (max.z - min.z) / 2,
          },
        },
      ],
    };
  });
  // The seat socket rides the pelvis, so none of the legs' bones repeats it.
  const subjectBones: AutoMovieHumanoidBone[] = [...legs, seatSocket.bone];
  // The arm trajectory uses the resolved legs when it is prepared afterwards.
  const problem: IAutoMovieMotionHumanBodyFitTypes.IProps = {
    body,
    posture: start,
    self: false,
    targets,
    variables: HUMAN_FIT_VARIABLES_BODY.filter(
      (variable) =>
        variable.kind === "place" ||
        (variable.kind === "heading" && variable.axis === "pitch") ||
        (variable.kind === "angle" &&
          (variable.bone === "leftUpperLeg" ||
            variable.bone === "leftLowerLeg" ||
            variable.bone === "rightUpperLeg" ||
            variable.bone === "rightLowerLeg" ||
            variable.bone === "leftFoot" ||
            variable.bone === "leftToes" ||
            variable.bone === "rightFoot" ||
            variable.bone === "rightToes")),
    ),
  };
  const geometry: IAutoMovieMotionHumanBodyFitTypes.IExterior = {
    bones: subjectBones,
    obstacles: [...exterior, ...treadSurfaces],
    clearanceBones: legs,
    contacts: [
      {
        bone: seatSocket.bone,
        subject: support.subject,
        part: support.seat.deck.id,
      },
      ...treads.map(({ side }: (typeof treads)[number], index: number): IAutoMovieMotionHumanBodyFitTypes.IExteriorContact => ({
        bone: [`${side}Foot`, `${side}Toes`] as const,
        subject: support.subject,
        part: treadSurfaces[index]!.part,
      })),
    ],
  };
  // Move the geometric reach seed into a neighborhood of the fixed material
  // anchors before enforcing both exact positions in every linear step.
  const bound: ReturnType<typeof prepareHumanBodyFitExterior> =
    prepareHumanBodyFitExterior(body, geometry);
  if (!bound.success) return { ...bound, value: null };
  const fit: ReturnType<typeof prepareHumanBodyFitFit> = prepareHumanBodyFitFit(problem, bound.value);
  const relaxedTargets: readonly IAutoMovieMotionHumanBodyFitTypes.ITarget[] =
    targets.map(
      ({
        required: _required,
        ...relaxed
      }: IAutoMovieMotionHumanBodyFitTypes.ITarget): IAutoMovieMotionHumanBodyFitTypes.ITarget =>
        relaxed,
    );
  function solveFrom(
    seed: IAutoMovieMotionHumanPosture,
  ): IAutoMovieMotionHumanBodyFitTypes.IResult {
    const neighborhood: IAutoMovieMotionHumanBodyFitTypes.IResult = fit({
      ...problem,
      posture: seed,
      targets: relaxedTargets,
    });
    return admittedFit(neighborhood, seatSocket.bone, targets.length)
      ? neighborhood
      : fit({ ...problem, posture: neighborhood.posture });
  }
  let first: IAutoMovieMotionHumanBodyFitTypes.IResult = solveFrom(start);
  if (!admittedFit(first, seatSocket.bone, targets.length)) {
    const alternate: IAutoMovieMotionHumanBodyFitTypes.IResult =
      solveFrom(unseeded);
    if (admittedFit(alternate, seatSocket.bone, targets.length))
      first = alternate;
  }
  if (!admittedFit(first, seatSocket.bone, targets.length)) {
    for (const flex of flexions) flex();
    const flexed: IAutoMoviePose = resolve({ ...preferred, root, limbs: forwardLimbs }).pose;
    const diagonal: IAutoMovieMotionHumanPosture =
      resolvedJoints({ ...preferred, root }, flexed);
    first = solveFrom(levelFeet(diagonal, flexed));
  }
  if (!admittedFit(first, seatSocket.bone, targets.length)) {
    const closest: typeof first.exterior = first.exterior;
    const gaps = (first.exteriorContacts ?? []).map(
      ({ bone, part, separation }) =>
        `${bone} to ${part} ${separation.toExponential(3)} m`,
    );
    const anchors = first.residuals.map(
      ({ point }, index) =>
        `${targets[index]!.bone} anchor ${point.toExponential(3)} mm`,
    );
    const details = [first.reason, ...gaps, ...anchors].join(", ");
    const reason: string =
      closest !== undefined && closest.separation < 0
        ? `the ${closest.bone} penetrates ${closest.subject}.${closest.part} by ${(-closest.separation).toExponential(3)} m (${details})`
        : `the rider did not retain the seat and both treads (${details})`;
    return { success: false, value: null, errors: [mountFootrestError(support, reason)] };
  }

  const posture = first.posture;
  const shown: IAutoMoviePose = resolve(posture).pose;
  const bones: IAutoMovieResolvedBones = preparePoseBones(body, subjectBones)(
    shown,
  );
  const pelvisFrame: IAutoMovieRigidTransform = {
    position: AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      seatSocket,
    )(
      bones[AutoMovieEngineBoneIndex[seatSocket.bone]]!,
    ),
    rotation: support.seat.frame.rotation,
  };
  const pelvic = AutoMovieEngineRigidTransform.prepareRelative(
    support.seat.frame,
  )(pelvisFrame).position;
  const placedBody = prepareHumanColliderPlacement(body)(bones);
  const overlap: ReturnType<typeof legOverlap> = legOverlap(placedBody);
  if (!overlap.success) return { ...overlap, value: null };
  if (overlap.value)
    return {
      success: false,
      value: null,
      errors: [mountFootrestError(support, "the fitted legs overlap")],
    };
  const near = admitted(
    body,
    left,
    shown,
    bones,
    first.exteriorContacts?.find(({ part }) => part === treadSurfaces[0]!.part),
  );
  const far = admitted(
    body,
    right,
    shown,
    bones,
    first.exteriorContacts?.find(({ part }) => part === treadSurfaces[1]!.part),
  );
  if (near === undefined || far === undefined) {
    if (near === undefined)
      errors.push(mountFootrestError(support, "the left foot has no bearing point on its tread", "left"));
    if (far === undefined)
      errors.push(mountFootrestError(support, "the right foot has no bearing point on its tread", "right"));
    return { success: false, value: null, errors };
  }
  if (
    !supports(body, shown, support, placedBody, pelvisFrame, pelvic, [
      near.bearing,
      far.bearing,
    ])
  )
    return {
      success: false,
      value: null,
      errors: [mountFootrestError(support, "the actual seat and treads cannot support the fitted rider")],
    };
  return {
    success: true,
    value: { posture, feet: { left: near.goal, right: far.goal } },
  };
}
