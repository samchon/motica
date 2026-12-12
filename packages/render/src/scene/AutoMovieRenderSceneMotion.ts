import type {
  AutoMovieHumanoidBone,
  IAutoMovieClip,
  IAutoMovieExpression,
  IAutoMovieHumanVisemeWeights,
  IAutoMovieLight,
  IAutoMovieRigLocalTransform,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import type * as THREE from "three";

import { applySceneExpression } from "../internal/skeletal-pose/applySceneExpression";
import { applySceneLightMotion } from "../internal/skeletal-pose/applySceneLightMotion";
import { applySceneObjectTransform } from "../internal/skeletal-pose/applySceneObjectTransform";
import { applySceneRigLocals } from "../internal/skeletal-pose/applySceneRigLocals";
import { createScenePhysicalPoseAdapter } from "../internal/skeletal-pose/createScenePhysicalPoseAdapter";
import { invalidateSkinnedPose as invalidateSkinnedPoseInternal } from "../internal/skeletal-pose/invalidateSkinnedPose";
import { isObjectInSceneFrame } from "../internal/skeletal-pose/isObjectInSceneFrame";
import { occluded as occludedInternal } from "../internal/skeletal-pose/occluded";
import { prepareSceneObjectMotion } from "../internal/skeletal-pose/prepareSceneObjectMotion";
import { prepareSceneObjectMotions } from "../internal/skeletal-pose/prepareSceneObjectMotions";
import { readSceneExpressionChannels } from "../internal/skeletal-pose/readSceneExpressionChannels";
import type { IAutoMovieRenderExpressionReadiness } from "./IAutoMovieRenderExpressionReadiness";
import type { IAutoMovieRenderModelObject } from "./IAutoMovieRenderModelObject";

/** Public operations for Auto Movie Render Scene Motion. */
export namespace AutoMovieRenderSceneMotion {
  /**
   * Invalidate posed-mesh caches and bounds under this root.
   *
   * Call after changing bones, morph influences or skin geometry. The next
   * query recomputes them, including bounds on foreign Three.js skinned meshes.
   *
   * @param root A built model's root, or any subtree containing skinned meshes.
   */
  export function invalidateSkinnedPose(root: THREE.Object3D): void {
    invalidateSkinnedPoseInternal(root);
  }

  /**
   * Display complete absolute, parent-relative rig transforms.
   *
   * Write unit scales and refresh world matrices and skin caches. Refuse a
   * missing or extra bone slot, malformed tuple or quaternion whose squared norm
   * differs from one by more than 1e-6 before any mutation. A nonrigged target
   * takes an empty map.
   */
  export function applyRigLocals(
    target: IAutoMovieRenderModelObject,
    locals: ReadonlyMap<AutoMovieHumanoidBone, IAutoMovieRigLocalTransform>,
    root: IAutoMovieRigLocalTransform,
  ): void {
    applySceneRigLocals(target, locals, root);
  }

  /**
   * Apply solved world bone frames to an existing complete skin rig, retaining
   * unlisted bones' authored local transforms.
   */
  export function createPhysicalPoseAdapter(
    model: IAutoMovieRenderModelObject,
  ): (poses: Readonly<Record<string, IAutoMovieRigidTransform>>) => void {
    return createScenePhysicalPoseAdapter(model);
  }

  /**
   * Copy local translation in metres, quaternion and dimensionless scale.
   *
   * The caller owns subsequent world-matrix updates.
   */
  export function applyTransform(
    obj: THREE.Object3D,
    t: IAutoMovieTransform,
  ): void {
    applySceneObjectTransform(obj, t);
  }

  /**
   * Apply a sampled expression and invalidate skin caches.
   *
   * Match imported morph targets by exact or case-insensitive name. Dialogue
   * visemes blend by weight and replace the same authored ARKit channels.
   */
  export function applyExpression(
    target: IAutoMovieRenderModelObject,
    expression: IAutoMovieExpression | null,
    visemes?: IAutoMovieHumanVisemeWeights,
  ): void {
    applySceneExpression(target, expression, visemes);
  }

  /**
   * Report carried and missing channels in request order.
   *
   * Use the same morph-target and expression-sink names as `applyExpression`.
   *
   * @param target The built model.
   * @param channels The channels the performance needs.
   * @returns The carried and missing channels, in the order asked.
   */
  export function expressionChannels(
    target: IAutoMovieRenderModelObject,
    channels: readonly string[],
  ): IAutoMovieRenderExpressionReadiness.IChannels {
    return readSceneExpressionChannels(target, channels);
  }

  /**
   * Test whether each world point lies inside the frame and camera depth range.
   *
   * Update camera matrices first. World points use metres.
   *
   * @param camera The delivery camera, with updated matrices.
   * @param points The world points, metres.
   * @returns One flag per point, in order.
   */
  export function framed(
    camera: THREE.Camera,
    points: readonly IAutoMovieVector3[],
  ): boolean[] {
    return isObjectInSceneFrame(camera, points);
  }

  /**
   * Report which world points something hides from a camera: a visible mesh,
   * the signer's own body included, crosses the sight line from the camera to
   * the point before the point itself. A hit within olerance of the point is
   * its own surface, such as the skin of the hand whose pad is the point.
   * Skinned meshes are hit as displayed. Pose the scene, update its world
   * matrices and the camera's, then read the hand and face points a signed
   * exchange needs; a hidden one is not legible in that shot.
   *
   * @param scene The posed scene.
   * @param camera The delivery camera.
   * @param points The world points, metres.
   * @param tolerance Depth around each point that counts as its own surface,
   *   metres; 0.01 when absent.
   * @returns One flag per point, in order: true when it is hidden.
   */
  export const occluded: typeof occludedInternal = occludedInternal;

  /**
   * Prepare writes for an object's transform and morph channels.
   *
   * Resolve matching parent coordinates for world-space clip values. Unresolved
   * targets and absent channels receive no writes. Restore staged values before
   * changing clips if later writes should reveal those values.
   */
  export function prepareObjectMotion(
    clip: IAutoMovieClip,
  ): (
    t: number,
    resolve: (node: string) => THREE.Object3D | undefined,
  ) => void {
    return prepareSceneObjectMotion(clip);
  }

  /**
   * Apply object clips by per-channel authority.
   *
   * Future-only channels write nothing. Match target parent coordinates and
   * restore any staged values that should show when authority ends.
   */
  export function prepareObjectMotions(
    clips: readonly IAutoMovieClip[],
  ): (
    t: number,
    resolve: (node: string) => THREE.Object3D | undefined,
  ) => void {
    return prepareSceneObjectMotions(clips);
  }

  /**
   * Write the shot's resolved lighting at the sampled second.
   *
   * Resolve lights by id. Write staged values even for lights with no clip, and
   * skip lights the host does not supply. A refusal still applies each
   * independently resolved light track and returns the original findings.
   */
  export function applyLightMotion(
    lights: readonly IAutoMovieLight[],
    clips: readonly IAutoMovieClip[],
    seconds: number,
    resolve: (light: string) => THREE.Light | undefined,
  ): ReturnType<typeof applySceneLightMotion> {
    return applySceneLightMotion(lights, clips, seconds, resolve);
  }
}
