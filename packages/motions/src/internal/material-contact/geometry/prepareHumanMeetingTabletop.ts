import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionMeeting,
  IAutoMovieMotionMeetingKind,
  IAutoMovieMotionMeetingRole,
  IAutoMovieMotionMeetingTiming,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieSeededChainFit,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { prepareHumanArmObstacles } from "../../arm-clearance/HumanArmClearance";
import { prepareFitHumanLimb } from "../../arm-pose-planning/prepareFitHumanLimb";
import { prepareHumanArmOvershoot } from "../../arm-trajectory/kinematics/prepareHumanArmOvershoot";
import { prepareHumanJointRom } from "../../body-kinematics/prepareHumanJointRom";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareReadHumanLimbSeed } from "../../body-kinematics/prepareReadHumanLimbSeed";
import type { IHumanColliderPlacementPlaced } from "../../collider-placement/IHumanColliderPlacementPlaced";
import { prepareHumanColliderPlacementPlace } from "../../collider-placement/prepareHumanColliderPlacementPlace";
import { prepareFrame as humanHandPrepareFrame } from "../../hand-placement/human-hand/prepareFrame";
import { prepareReach as humanHandPrepareReach } from "../../hand-placement/human-hand/prepareReach";
import { prepareHumanMaterialContact } from "../site/prepareHumanMaterialContact";
import { HUMAN_MATERIAL_CONTACT_NORMAL } from "./HUMAN_MATERIAL_CONTACT_NORMAL";
import type { IHumanMaterialContactFace } from "./IHumanMaterialContactFace";
import type { ITabletopArm } from "./ITabletopArm";
import type { ITabletopRole } from "./ITabletopRole";
import { TABLETOP_COSINE } from "./TABLETOP_COSINE";
import { clearTabletopArm } from "./clearTabletopArm";
import { nearTabletopEdge } from "./nearTabletopEdge";
import { prepareHumanMaterialContactBody } from "./prepareHumanMaterialContactBody";
import { prepareHumanMaterialContactPoint } from "./prepareHumanMaterialContactPoint";
import { prepareHumanMaterialContactWorld } from "./prepareHumanMaterialContactWorld";
import { refuseTabletopCast } from "./refuseTabletopCast";
import { refuseTabletopReach } from "./refuseTabletopReach";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Bind the authored tabletop geometry to the shared meeting clock. */
export function prepareHumanMeetingTabletop(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanMeeting.IShareArmWrestle,
  kind: IAutoMovieMotionMeetingKind,
): IAutoMovieResult<IAutoMovieMotionMeetingKind, IAutoMovieMotionError, null> {
  const first = "first";
  const second = "second";
  if (props.roles.length !== 2 || !props.roles.some((role) => role.name === first) || !props.roles.some((role) => role.name === second))
    return refuseTabletopCast(props.roles, context.offset);
  const selections: Readonly<Record<"first" | "second", ITabletopRole>> = {
    first: select(first),
    second: select(second),
  };
  const placed: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: props.clasp })(0);
  if (!placed.success) return placed;
  const clasp: IAutoMovieRigidTransform = placed.value;
  const rotation: IAutoMovieRigidTransform["rotation"] =
    AutoMovieEngineQuaternion.normalize(clasp.rotation);
  const position: IAutoMovieVector3 = { ...clasp.position };
  const frames: IAutoMovieMotionMeeting.ITabletop["frames"] = {
    first: { position, rotation },
    second: {
      position,
      rotation: AutoMovieEngineQuaternion.multiply(rotation, {
        x: 0,
        y: 0,
        z: 1,
        w: 0,
      }),
    },
  };
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    rotation,
    HUMAN_MATERIAL_CONTACT_NORMAL,
  );
  const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    rotation,
    { x: 0, y: 0, z: 1 },
  );
  const palms: Readonly<
    Record<"first" | "second", IAutoMovieMotionHumanHand.IFrame>
  > = {
    first: { point: position, normal, forward },
    second: {
      point: position,
      normal: AutoMovieEngineVector3.scale(normal, -1),
      forward,
    },
  };
  // The regular and settled readers both index the prepared choice by name.
  // Build the identity in declared role order, including actor assignments.
  // Either sign describes the same rotation. At a half turn, the first
  // nonzero vector component decides the sign of the key.
  const { x, y, z, w } = rotation;
  const sign: number = (w || x || y || z) < 0 ? -1 : 1;
  const role = ({ subject, side, support }: ITabletopRole): string =>
    `${subject}/${side}/${support.prop}/${support.point}`;
  const name: string =
    `${kind.name}:${role(selections.first)};${role(selections.second)};` +
    `${position.x},${position.y},${position.z};` +
    `${x * sign},${y * sign},${z * sign},${w * sign}`;
  return { ...placed, value: {
    ...kind,
    name,
    surfaces: (): IAutoMovieMotionMeetingKind.ISurfaceResult => ({ success: true, value: palms }),
    tabletop: (
      roles: readonly IAutoMovieMotionMeetingRole[],
      instants: IAutoMovieMotionMeetingTiming,
    ): IAutoMovieResult<IAutoMovieMotionMeeting.ITabletop, IAutoMovieMotionError, null> => {
      const [own, other] = roles;
      if (
        own?.name !== first ||
        other?.name !== second ||
        own.subject !== selections.first.subject ||
        other.subject !== selections.second.subject
      )
        return refuseTabletopCast(roles, instants.stroke);
      const warnings: IAutoMovieMotionError[] = [];
      const a: ReturnType<typeof fit> = fit(first, own, instants, warnings);
      const b: ReturnType<typeof fit> = fit(second, other, instants, warnings);
      if (!a.success || !b.success)
        return {
          success: false,
          value: null,
          errors: [...(a.success ? [] : a.errors), ...(b.success ? [] : b.errors)],
          ...(warnings.length === 0 ? {} : { warnings }),
        };
      if (
        !nearTabletopEdge(a.value.palm.point, b.value.palm.point) ||
        AutoMovieEngineVector3.dot(a.value.palm.normal, b.value.palm.normal) > -TABLETOP_COSINE ||
        !clearTabletopArm(a.value, b.value)
      )
        return { ...refuseHumanMotion({
          kind: "reach",
          axis: "clasp",
          value: props.clasp,
          reason: "the displayed tabletop clasp separates the palms or intersects the other performer",
          fix: "place the seated performers and the clasp where both palms meet and their arms clear",
        }, instants.stroke, position), ...(warnings.length === 0 ? {} : { warnings }) };
      return {
        success: true,
        ...(warnings.length === 0 ? {} : { warnings }),
        value: {
          frames,
          elbows: { first: a.value.support, second: b.value.support },
          poses: { first: a.value.pose, second: b.value.pose },
        },
      };
    },
  } };

  function select(name: "first" | "second"): ITabletopRole {
    const { subject, side } = props.roles.find((role) => role.name === name)!;
    return { subject, side, support: { ...props.elbows[name] } };
  }

  function fit(
    name: "first" | "second",
    role: IAutoMovieMotionMeetingRole,
    instants: IAutoMovieMotionMeetingTiming,
    warnings: IAutoMovieMotionError[],
  ): IAutoMovieResult<ITabletopArm, IAutoMovieMotionError, null> {
    const { side, support } = selections[name];
    if (role.seated !== true || role.entry === undefined)
      return refuseHumanMotion({
        kind: "participant",
        axis: `roles.${name}`,
        value: role.subject,
        reason: "the tabletop fit requires a displayed seated entry",
        fix: "seat the performer before its part of the meeting",
      }, instants.stroke);
    function refuseSupport(
      reason: string,
      source?: IAutoMovieMotionError,
    ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
      return refuseHumanMotion({
        kind: "affordance",
        axis: `elbows.${name}`,
        value: support,
        reason,
        fix: "name a stationary finite face whose origin bears on the displayed elbow",
        performer: role.subject,
        ...(source === undefined ? {} : { source }),
      }, instants.stroke);
    }
    const bound: ReturnType<typeof readHumanPropBinding> =
      readHumanPropBinding(context, support.prop, instants.stroke - context.offset);
    warnings.push(...(bound.warnings ?? []));
    if (!bound.success)
      return {
        ...bound,
        errors: bound.errors.flatMap((error: IAutoMovieMotionError): readonly IAutoMovieMotionError[] =>
          refuseSupport("the declared elbow support prop is unavailable", error).errors,
        ),
      };
    const prop: IAutoMovieMotionHumanPropReader = bound.value;
    if (prop.restsThrough?.(instants.relax) !== true)
      return refuseSupport(
        "the elbow support must be proven stationary through the key and its dwell",
      );
    const site: ReturnType<ReturnType<typeof prepareHumanMaterialContact>> =
      prepareHumanMaterialContact(prop, support.point)(instants.stroke);
    if (site === undefined)
      return refuseSupport("the declared elbow support has no finite receiving face");
    const opening: ReturnType<typeof site.opening> = site.opening();
    warnings.push(...(opening.warnings ?? []));
    if (!opening.success) return { ...opening, value: null };
    const face: IHumanMaterialContactFace = opening.value;
    const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      face.frame.rotation,
      HUMAN_MATERIAL_CONTACT_NORMAL,
    );
    if (
      up.y < TABLETOP_COSINE ||
      prepareHumanMaterialContactPoint(face)(face.frame.position) === undefined
    )
      return refuseSupport(
        "the declared point is outside its receiving face or the face does not point up",
      );

    const { body } = role;
    const limb = `${side}Arm` as const;
    const hand = `${side}Hand` as const;
    const lower = `${side}LowerArm` as const;
    const upper = `${side}UpperArm` as const;
    const target: IAutoMovieMotionHumanHand.IFrame = palms[name];
    const wrist: IAutoMovieMotionHumanHand.IWrist =
      humanHandPrepareReach(body, side, "palm", "flat")(target);
    const read: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
    const entered: IAutoMovieResolvedBones = read(role.entry.pose);
    const shoulder: IAutoMovieVector3 | undefined =
      entered[AutoMovieEngineBoneIndex[upper]]?.worldPosition;
    const enteredElbow: IAutoMovieVector3 | undefined =
      entered[AutoMovieEngineBoneIndex[lower]]?.worldPosition;
    const chain = body.chains[limb];
    if (
      shoulder === undefined ||
      enteredElbow === undefined ||
      chain === undefined
    )
      return refuseTabletopReach(name, role, "the body has no mapped arm chain", instants.stroke);

    // Use the displayed, supported entry to locate the elbow joint above its
    // physical bearing. A collider's bearing need not lie under that joint.
    const material: ReturnType<typeof prepareHumanMaterialContactBody> =
      prepareHumanMaterialContactBody(body, [lower], site.prepareContact());
    warnings.push(...(material.warnings ?? []));
    if (!material.success) return material;
    const world: ReturnType<typeof prepareHumanMaterialContactWorld> =
      prepareHumanMaterialContactWorld(face);
    const elbow: IAutoMovieVector3 = enteredElbow;
    if (!bears(material.value(entered, face.frame)))
      return refuseSupport(
        "the displayed entry elbow must already bear on the declared point",
      );
    if (
      Math.abs(
        AutoMovieEngineVector3.distance(shoulder, elbow) -
          AutoMovieEngineVector3.length(chain.lowerOffset),
      ) > AutoMovieEngineFilmTolerance.SITE ||
      Math.abs(
        AutoMovieEngineVector3.distance(wrist.point, elbow) -
          AutoMovieEngineVector3.length(chain.effectorOffset),
      ) > AutoMovieEngineFilmTolerance.SITE
    )
      return refuseTabletopReach(
        name,
        role,
        "the support and clasp do not close both displayed arm lengths",
        instants.stroke,
      );

    const readPalm: ReturnType<typeof humanHandPrepareFrame> =
      humanHandPrepareFrame(body, side, "palm", "flat");
    const enteredPalm: IAutoMovieMotionHumanHand.IFrame = readPalm(entered);
    let pose: IAutoMoviePose = role.entry.pose;
    let bones: IAutoMovieResolvedBones = entered;
    let palm: IAutoMovieMotionHumanHand.IFrame = enteredPalm;
    if (!reachesKey(bones, palm)) {
      const goal: IAutoMovieHumanLimbGoal = {
        point: wrist.point,
        rotation: wrist.rotation,
        bend: elbow,
        elbow: "placed",
      };
      const opposite: AutoMovieHumanSide = side === "left" ? "right" : "left";
      const fitArm: ReturnType<typeof prepareFitHumanLimb> = prepareFitHumanLimb(body, limb);
      const enteredWrist: IAutoMovieVector3 | undefined =
        entered[AutoMovieEngineBoneIndex[hand]]?.worldPosition;
      // The displayed hinge already closes at this wrist. Prescribe its
      // swivel and branch, keeping the twist that puts the elbow on the pad.
      // The fitter places this seed through its closed-form hinged chain.
      const seed: IAutoMovieSwivelSeed | null =
        enteredWrist !== undefined &&
        AutoMovieEngineVector3.distance(enteredWrist, wrist.point) <=
          AutoMovieEngineFilmTolerance.RIGID
          ? prepareReadHumanLimbSeed(body, limb)(role.entry.pose)
          : null;
      const fitted: ReturnType<typeof fitArm> = fitArm(
        role.entry.pose,
        goal,
        [opposite],
        undefined,
        seed === null
          ? undefined
          : {
              ...seed,
              prescribed: true,
              tolerance: AutoMovieEngineRomTolerance,
            },
        instants.stroke,
      );
      warnings.push(...(fitted.warnings ?? []));
      if (!fitted.success) return fitted;
      let fit: IAutoMovieSeededChainFit = fitted.value;
      pose = fit.pose;
      bones = read(pose);
      palm = readPalm(bones);
      if (seed?.twist !== undefined && !reachesKey(bones, palm)) {
        // Let the forearm share a turn the wrist alone cannot take. The same
        // hinge branch and swivel still locate the bearing, which is read back.
        const shared: ReturnType<typeof fitArm> = fitArm(role.entry.pose, goal, [opposite], undefined, {
          swivel: seed.swivel,
          branch: seed.branch,
          prescribed: true,
          tolerance: AutoMovieEngineRomTolerance,
        }, instants.stroke);
        warnings.push(...(shared.warnings ?? []));
        if (!shared.success) return shared;
        fit = shared.value;
        pose = fit.pose;
        bones = read(pose);
        palm = readPalm(bones);
      }
      const obstacles = prepareHumanArmObstacles(body, [opposite])(entered);
      const obstruction = prepareHumanArmOvershoot(body, side)(
        obstacles,
        undefined,
        elbow,
      );
      const shownElbow: IAutoMovieVector3 =
        bones[AutoMovieEngineBoneIndex[lower]]!.worldPosition;
      const shownWrist: IAutoMovieVector3 | undefined =
        bones[AutoMovieEngineBoneIndex[hand]]?.worldPosition;
      const blocked: number =
        shownWrist === undefined
          ? Infinity
          : obstruction(shownElbow, shownWrist);
      const rom = prepareHumanJointRom(body);
      const range: number[] = [upper, lower, hand].map((bone): number => {
        const joint = pose.joints.find((joint) => joint.bone === bone);
        return rom(bone)([
          joint?.flexion ?? 0,
          joint?.abduction ?? 0,
          joint?.twist ?? 0,
        ]);
      });
      const materialKey: IAutoMovieMotionHumanContactWindow.IMaterial | undefined = material.value(bones, face.frame);
      const score: IAutoMovieSeededChainFit["value"] = fit.value;
      if (
        (score?.overshoot ?? 0) > 0 ||
        blocked > 0 ||
        range.some((degrees): boolean => degrees > AutoMovieEngineRomTolerance) ||
        !reachesKey(bones, palm)
      ) {
        const gap = (
          a: IAutoMovieVector3 | undefined,
          b: IAutoMovieVector3,
        ): string =>
          a === undefined
            ? "unavailable"
            : (1000 * AutoMovieEngineVector3.distance(a, b)).toFixed(3);
        const shownGaps: string = [
          gap(bones[AutoMovieEngineBoneIndex[upper]]?.worldPosition, shoulder),
          gap(shownElbow, elbow),
          gap(shownWrist, wrist.point),
          gap(palm.point, target.point),
        ].join(", ");
        const plane: string =
          materialKey === undefined
            ? "unavailable"
            : (1000 * materialKey.clearance).toFixed(3);
        return refuseTabletopReach(
          name,
          role,
          "the displayed shoulder, elbow, wrist and palm do not hold the same key within range" +
            ` (shoulder/elbow/wrist/palm gaps mm: ${shownGaps};` +
            ` entry wrist/palm gaps mm: ${gap(enteredWrist, wrist.point)}, ${gap(enteredPalm.point, target.point)};` +
            ` palm normal/forward dots: ${AutoMovieEngineVector3.dot(palm.normal, target.normal).toFixed(5)}, ${AutoMovieEngineVector3.dot(palm.forward, target.forward).toFixed(5)};` +
            ` pad plane/site gaps mm: ${plane}, ${gap(materialKey?.point, { x: 0, y: 0, z: 0 })};` +
            ` upper/lower/hand range excess degrees: ${range.map((degrees) => degrees.toFixed(4)).join(", ")};` +
            ` self-obstruction score degrees at exact/placed keys: ${obstruction(elbow, wrist.point).toFixed(4)}, ${blocked.toFixed(4)};` +
            ` fitted overshoot degrees: ${score?.overshoot.toFixed(4) ?? "unavailable"})`,
          instants.stroke,
        );
      }
      if (!bears(materialKey))
        return refuseSupport(
          "the displayed elbow exterior does not bear on the declared point",
        );
    }
    const segments: readonly IHumanColliderPlacementPlaced[] =
      prepareHumanColliderPlacementPlace(body.colliders.segments)(bones);
    return { success: true, value: { support: face.frame, palm, hand, pose, segments } };

    function reachesKey(
      shown: IAutoMovieResolvedBones,
      palm: IAutoMovieMotionHumanHand.IFrame,
    ): boolean {
      const joint: IAutoMovieResolvedBone | undefined =
        shown[AutoMovieEngineBoneIndex[hand]];
      return (
        joint !== undefined &&
        nearTabletopEdge(
          shown[AutoMovieEngineBoneIndex[upper]]!.worldPosition,
          shoulder!,
        ) &&
        nearTabletopEdge(shown[AutoMovieEngineBoneIndex[lower]]!.worldPosition, elbow) &&
        nearTabletopEdge(joint.worldPosition, wrist.point) &&
        nearTabletopEdge(palm.point, target.point) &&
        AutoMovieEngineVector3.dot(palm.normal, target.normal) >= TABLETOP_COSINE &&
        AutoMovieEngineVector3.dot(palm.forward, target.forward) >= TABLETOP_COSINE
      );
    }

    function bears(
      bearing: IAutoMovieMotionHumanContactWindow.IMaterial | undefined,
    ): boolean {
      return (
        bearing !== undefined &&
        bearing.clearance >= -AutoMovieEngineFilmTolerance.RIGID &&
        bearing.clearance <= AutoMovieEngineFilmTolerance.SITE &&
        AutoMovieEngineVector3.length(bearing.point) <= AutoMovieEngineFilmTolerance.SITE &&
        AutoMovieEngineVector3.distance(
          elbow,
          world({ ...bearing.point, y: bearing.clearance }),
        ) <= 2 * body.measure.forearmRadius
      );
    }
  }
}
