import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanCollidersCast } from "../collider-distance/prepareHumanCollidersCast";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { HUMAN_BEHIND_HEAD_OUTSIDE } from "../head-placement/HUMAN_BEHIND_HEAD_OUTSIDE";
import type { IHumanBehindHeadRay } from "../head-placement/IHumanBehindHeadRay";
import { prepareFingersHumanBehindHead } from "../head-placement/prepareFingersHumanBehindHead";
import { prepareRayHumanBehindHead } from "../head-placement/prepareRayHumanBehindHead";
import { frameHumanSurface } from "./frameHumanSurface";
import { prepareHumanBoneSurfaceFrame } from "./prepareHumanBoneSurfaceFrame";
import { prepareHumanPostureBones } from "./prepareHumanPostureBones";
import { prepareReferenceOnlyBodyBones } from "./prepareReferenceOnlyBodyBones";
import { readHumanBodySurfaceFrame } from "./readHumanBodySurfaceFrame";

/**
 * Where a palm lies on the back of the head beside the midline, on the
 * posture so far: the head's own colliders met by a ray toward the head's
 * centre (the `headBack` region's point moved the body's head radius in along
 * its normal), from behind it turned toward that side about the head's
 * vertical by `turn` (`solveHumanBehindHeadTurn`, solved by the command); +Y the colliders' outward
 * normal there, +Z the direction the fingers lie, toward the midline round the
 * head and up by the nape share `prepareFingersHumanBehindHead` takes, square to +Y. The turn is the least that leaves a
 * flat hand laid there short of the midline, so two hands laid there have
 * their fingertips meet at the midline and never reach into each other, and
 * each palm touches the head. The pre-migration rest law spaced the palms the
 * same way, by the hand's reach toward the midline (`restGoals.ts` at
 * 17f76734a^, case `behindHead`), but along a straight ray that passes beside
 * a head narrower than that reach.
 */
export function prepareHumanFrameBehindHead(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  turn: number,
): (posture: IAutoMovieMotionHumanPosture) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const region: IAutoMovieHumanoidSurfaces.IFrame = readHumanBodySurfaceFrame(
    body,
    "headBack",
  );
  const back: (bone: IAutoMovieResolvedBone) => IAutoMovieRigidTransform =
    prepareHumanBoneSurfaceFrame(region);
  const posed: (
    posture: IAutoMovieMotionHumanPosture,
  ) => IAutoMovieResolvedBones = prepareHumanPostureBones(
    body,
    region.bone === "head" ? ["head"] : [region.bone, "head"],
  );
  const regionIndex: number = AutoMovieEngineBoneIndex[region.bone];
  const headIndex: number = AutoMovieEngineBoneIndex.head;
  const only: (bones: IAutoMovieResolvedBones) => IAutoMovieResolvedBones =
    prepareReferenceOnlyBodyBones([headIndex]);
  const cast: (
    back: IAutoMovieVector3,
    outward: IAutoMovieVector3,
    across: IAutoMovieVector3,
  ) => (cosine: number, sine: number) => IHumanBehindHeadRay =
    prepareRayHumanBehindHead(body.measure.headRadius, side);
  const colliders: ReturnType<typeof prepareHumanCollidersCast> =
    prepareHumanCollidersCast(body);
  const cosine: number = Math.cos(turn);
  const sine: number = Math.sin(turn);
  const fingers: (
    head: IAutoMovieResolvedBone["worldRotation"],
  ) => (normal: IAutoMovieVector3) => IAutoMovieVector3 =
    prepareFingersHumanBehindHead(side);
  return (posture: IAutoMovieMotionHumanPosture): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> => {
    const bones: IAutoMovieResolvedBones = posed(posture);
    const nape: IAutoMovieRigidTransform = back(bones[regionIndex]!);
    const head: IAutoMovieResolvedBone = bones[headIndex]!;
    const ray: IHumanBehindHeadRay = cast(
      nape.position,
      AutoMovieEngineQuaternion.rotateVector(nape.rotation, {
        x: 0,
        y: 1,
        z: 0,
      }),
      AutoMovieEngineQuaternion.rotateVector(head.worldRotation, {
        x: 1,
        y: 0,
        z: 0,
      }),
    )(cosine, sine);
    const found: IAutoMovieMotionHumanColliders.IHit | undefined = colliders(
      only(bones),
    )(ray.from, ray.direction, 2 * HUMAN_BEHIND_HEAD_OUTSIDE);
    if (found === undefined)
      return refuseHumanMotion({
        kind: "base",
        axis: "target.name",
        value: "behindHead",
        reason: "The body's head has no colliders behind it to lay a palm on",
        fix: "choose a body with a head collider or name a supported site",
      });
    const y: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(found.normal);
    return { success: true, value: frameHumanSurface(found.point, y, fingers(head.worldRotation)(y)) };
  };
}
