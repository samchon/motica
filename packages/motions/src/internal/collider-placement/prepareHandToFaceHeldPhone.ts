import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieAffordance,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanProp,
  IAutoMoviePhysicalShape,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { readHumanHeldPoint } from "../held-prop/prepareHumanHeldPoint";
import { prepareHumanGripFrame } from "../object-grips/prepareHumanGripFrame";
import { HELD_PHONE_ARM } from "./HELD_PHONE_ARM";
import { HELD_PHONE_ROUNDING } from "./HELD_PHONE_ROUNDING";
import type { IHeldPhoneCase } from "./IHeldPhoneCase";
import type { IHeldPhoneGap } from "./IHeldPhoneGap";
import type { IHumanColliderPlacementPlaced } from "./IHumanColliderPlacementPlaced";
import { heldPhoneMillimetres } from "./heldPhoneMillimetres";
import { onHeldPhoneBoxFace } from "./onHeldPhoneBoxFace";
import { prepareHeldPhoneRefusal } from "./prepareHeldPhoneRefusal";
import { prepareHumanCollidersPlaced } from "./prepareHumanCollidersPlaced";

/**
 * Prepare the displayed check of a phone held to the ear against the skull and
 * the holding arm.
 *
 * Returns none for a prop other than one rigid box with a screen on a face.
 */
export function prepareHandToFaceHeldPhone(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  subject: string,
  clock: IAutoMovieMotionClock,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan["verifyDisplayed"], IAutoMovieMotionError, null> {
  const prop: IAutoMovieMotionHumanProp = context.prop(subject).prop;
  const box: IAutoMoviePhysicalShape | undefined = prop.shapes?.[0];
  if (
    prop.fixed === true ||
    prop.motion !== undefined ||
    prop.soft !== undefined ||
    prop.softSpan !== undefined ||
    prop.poseAt !== undefined ||
    prop.hasArticulations === true ||
    (prop.hasArticulations === undefined && prop.articulate !== undefined) ||
    prop.shapes?.length !== 1 ||
    box?.kind !== "box"
  )
    return { success: true, value: undefined };

  const screen: IAutoMovieAffordance | undefined = prop.affordances?.find(
    (affordance): boolean => affordance.id === "screen",
  );
  if (screen?.kind !== "surface" || screen.direction !== "normal")
    return { success: true, value: undefined };
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    screen.frame.rotation,
    { x: 0, y: 1, z: 0 },
  );
  if (!onHeldPhoneBoxFace(box, screen.frame.translation, normal)) return { success: true, value: undefined };

  const held: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(
    context,
    side,
    subject,
  );
  if (!held.success) return held;
  // The screen's rigid placement in the acquired grip is fixed. Bind it with
  // the neutral collider selection and read only the displayed frames below.
  const resolved: ReturnType<ReturnType<typeof readHumanHeldPoint>> =
    readHumanHeldPoint(held.value)(screen.id, context.offset);
  const warnings: readonly IAutoMovieMotionError[] = [...(held.warnings ?? []), ...(resolved.warnings ?? [])];
  if (!resolved.success) return { ...resolved, warnings };
  const attached: IAutoMovieMotionHumanHeld.IPointResult = resolved.value;
  const ear: IAutoMovieHumanoidSurfaces.IFrame =
    context.body.surfaces.regions[side === "left" ? "earLeft" : "earRight"];
  // The bones of the holding arm and its hand.
  const arm: (bone: AutoMovieHumanoidBone) => boolean = (
    bone: AutoMovieHumanoidBone,
  ): boolean => HELD_PHONE_ARM[side][bone] === true;
  const socket: AutoMovieHumanoidBone =
    context.body.surfaces.sockets[side === "left" ? "gripLeft" : "gripRight"]
      .bone;
  const requested: AutoMovieHumanoidBone[] = [ear.bone, socket];
  for (const bone of context.body.colliders.bones)
    if (arm(bone) && bone !== ear.bone && bone !== socket) requested.push(bone);
  // The skull's segment, resolved once from the ear's bone.
  const skullSegment: IAutoMovieMotionHumanColliders.ISegment | undefined =
    context.body.colliders.segments.find(
      (segment: IAutoMovieMotionHumanColliders.ISegment): boolean =>
        segment.bone === ear.bone,
    );
  const skullShapes: readonly IAutoMoviePhysicalShape[] =
    skullSegment?.shapes ?? [];
  const supports: ReturnType<
    typeof AutoMovieEnginePhysics.preparePhysicalShapeSupport
  >[] = skullShapes.map(
    (
      shape: IAutoMoviePhysicalShape,
    ): ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeSupport> =>
      AutoMovieEnginePhysics.preparePhysicalShapeSupport(shape),
  );
  // The placement carries each segment's preparation with its entry: whether
  // it is the skull's or an arm's, and each arm shape's distance to each skull
  // shape.
  const place: ReturnType<typeof prepareHumanCollidersPlaced<IHeldPhoneCase>> =
    prepareHumanCollidersPlaced(
      context.body,
      requested,
      (segment: IAutoMovieMotionHumanColliders.ISegment): IHeldPhoneCase => {
        const lateral: boolean = arm(segment.bone as AutoMovieHumanoidBone);
        return {
          skull: segment === skullSegment,
          arm: lateral,
          gaps: lateral
            ? segment.shapes.map(
                (collider: IAutoMoviePhysicalShape): IHeldPhoneGap[] =>
                  skullShapes.map(
                    (shape: IAutoMoviePhysicalShape): IHeldPhoneGap =>
                      AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
                        collider,
                        shape,
                      ),
                  ),
              )
            : [],
        };
      },
    );
  const placeEar: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace
  > = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
    ear,
  );
  const frameOf: ReturnType<typeof prepareHumanGripFrame> =
    prepareHumanGripFrame(context.body, { side });

  const ready: number = context.offset + clock.time("ready");
  const strokeEnd: number = context.offset + clock.time("strokeEnd");
  const relax: number = context.offset + clock.time("relax");
  const earAt: number = AutoMovieEngineBoneIndex[ear.bone];
  const socketAt: number = AutoMovieEngineBoneIndex[socket];
  const refuse: ReturnType<typeof prepareHeldPhoneRefusal> = prepareHeldPhoneRefusal(
    context,
    side,
    subject,
  );
  const value: NonNullable<IAutoMovieMotionHumanActionPlan["verifyDisplayed"]> =
    (prepareBones, interval): readonly IAutoMovieMotionError[] | undefined => {
    const start: number = Math.max(ready, interval?.start ?? ready);
    const end: number = Math.min(relax, interval?.end ?? relax);
    if (start > end) return;
    const bones: ReturnType<typeof prepareBones> = prepareBones(requested);
    const mid: number = (start + end) / 2;
    const witnesses: number[] = [start, mid, end];
    if (start < strokeEnd && strokeEnd < end && strokeEnd !== mid)
      witnesses.push(strokeEnd);
    for (const t of [...witnesses].sort((a: number, b: number): number => a - b)) {
      const shown: ReturnType<typeof bones> = bones(t);
      const head: IAutoMovieResolvedBone | undefined = shown[earAt];
      const skin: IHumanColliderPlacementPlaced<IHeldPhoneCase>[] = place(
        shown,
      );
      let skull: IHumanColliderPlacementPlaced<IHeldPhoneCase> | undefined;
      const arms: IHumanColliderPlacementPlaced<IHeldPhoneCase>[] = [];
      for (const part of skin) {
        if (part.prepared.skull) skull = part;
        if (part.prepared.arm) arms.push(part);
      }
      if (
        head === undefined ||
        skull === undefined ||
        skull.shapes.length === 0
      )
        return refuse(
          t,
          "the displayed ear has no supporting head collider",
          null,
        );

      if (shown[socketAt] === undefined)
        return refuse(t, "the acquired grip has no displayed wrist", null);
      const grip: IAutoMovieRigidTransform = frameOf(shown);
      const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        grip.position,
        AutoMovieEngineQuaternion.rotateVector(grip.rotation, attached.point),
      );
      const facing: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        grip.rotation,
        attached.direction,
      );
      const earPlace: IAutoMovieHumanoidSurfaces.IPlaceResult = placeEar(head);
      const miss: number = AutoMovieEngineVector3.distance(
        point,
        earPlace.point,
      );
      if (miss > HUMAN_ARM_TRAJECTORY_TOLERANCE / 1000)
        return refuse(
          t,
          `the displayed screen misses the ear by ${heldPhoneMillimetres(miss)} mm`,
          miss,
        );
      if (AutoMovieEngineVector3.dot(facing, earPlace.normal) >= 0)
        return refuse(
          t,
          "the displayed screen faces away from the anatomical ear",
          null,
        );

      // The physical case lies behind its verified front face. The entire
      // skull must stay on the other side of that plane.
      for (let j: number = 0; j < skull.shapes.length; ++j) {
        const nearest: IAutoMovieVector3 = supports[j]!(
          skull.pose,
          AutoMovieEngineVector3.scale(facing, -1),
        );
        const clearance: number = AutoMovieEngineVector3.dot(
          AutoMovieEngineVector3.subtract(nearest, point),
          facing,
        );
        if (clearance < -HELD_PHONE_ROUNDING)
          return refuse(
            t,
            `the displayed case crosses the head's supporting plane by ${heldPhoneMillimetres(-clearance)} mm`,
            clearance,
          );
        for (const part of arms)
          for (let i: number = 0; i < part.shapes.length; ++i) {
            const gap: number = part.prepared.gaps[i]![j]!(
              part.pose,
              skull.pose,
            );
            if (gap < -HELD_PHONE_ROUNDING)
              return refuse(
                t,
                `the displayed ${part.bone} crosses the head by ${heldPhoneMillimetres(-gap)} mm`,
                gap,
              );
          }
      }
    }
  };
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}
