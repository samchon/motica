import {
  AutoMovieEngineKinematics,
  AutoMovieEngineSkinning,
} from "@automovie/engine";
import {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieHelperBone,
  IAutoMovieMeshMorphTarget,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieSkeleton,
  IAutoMovieSkinRollHelper,
  IAutoMovieTransform,
  type IAutoMovieJointAxes,
  type IAutoMovieRestFrame,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IAutoMovieRenderModelInstance } from "../../scene/IAutoMovieRenderModelInstance";
import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import { isMesh } from "../three-kinds/isMesh";
import { CONTACT_BINDING } from "./CONTACT_BINDING";
import type { IContactBinding } from "./IContactBinding";
import type { IContactMesh } from "./IContactMesh";
import type { IPreparedPoseMorph } from "./IPreparedPoseMorph";
import { POSE_IDENTITY_ROOT } from "./POSE_IDENTITY_ROOT";
import { POSE_UNIT_SCALE } from "./POSE_UNIT_SCALE";
import { applySceneObjectTransform } from "./applySceneObjectTransform";
import { invalidateSkinnedPose } from "./invalidateSkinnedPose";
import { morphTargetDriversOf } from "./morphTargetDriversOf";
import { readHelperSkinBone } from "./readHelperSkinBone";

/**
 * Apply a IAutoMoviePose to a built model by running the engine's
 * forward kinematics and writing each bone's local rotation onto the
 * corresponding `THREE.Bone`. The pose's root transform (if any) is applied to
 * the model root.
 *
 * The engine owns the math (semantic angles → quaternions), so the viewer only
 * copies results onto `three.js` objects, keeping rendering a thin, swappable
 * layer over the deterministic core.
 *
 * `restFrames` optionally reads each joint angle as **clinical** and maps it
 * into the rig's rest-relative space before articulating (e.g. abduction 180
 * raises either arm overhead regardless of side); omit it to treat the pose's
 * angles as raw rig-space, the historical behaviour.
 *
 * The skeleton's helpers first add the shares of the humanoid bones' angles
 * they follow, as an eyelid follows its eye, then take the local frames
 * `AutoMovieEngineSkinning.prepareHelperLocals` composes from the pose's
 * `helpers`, the same frames the engine skins with.
 *
 * Morph targets that `buildModel` recorded as pose-driven take the weights
 * `resolveMorphTargetWeights` computes from the same followed pose, so a
 * corrective follows every applied pose; expression-written targets are left
 * alone. Every
 * skinned mesh then starts a new pose revision
 * (invalidateSkinnedPose), so its bounds and vertex queries
 * follow the pose the shader draws.
 *
 * Returns the skeleton bones the FK resolved but the model's bone map does not
 * carry (#1051). A deliberately partial imported map (a VRM without toes)
 * reports its unmapped bones every call: the host compares against what it
 * MEANT to map, so a typo in the bone map is distinguishable from an
 * intentional gap instead of both silently not articulating.
 */
export function prepareApplyPose(
  target: IAutoMovieRenderModelObject,
  skeleton: IAutoMovieSkeleton,
  jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
  restFrames?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>>,
): IAutoMovieRenderModelInstance["applyPose"] {
  const topology = AutoMovieEngineKinematics.indexSkeletonTopology(skeleton);
  const resolve = AutoMovieEngineKinematics.prepareResolvePose(
    skeleton,
    jointAxes,
    restFrames,
    topology,
  );
  const bones = topology.reachableBones.map((bone) => ({
    bone,
    object: target.bones.get(bone),
  }));
  const skipped = bones
    .filter(({ object }) => object === undefined)
    .map(({ bone }) => bone);
  const restRotationByBone: Map<AutoMovieHumanoidBone, IAutoMovieQuaternion> =
    new Map(
      skeleton.bones.map(
        (b: IAutoMovieBone): [AutoMovieHumanoidBone, IAutoMovieQuaternion] => [
          b.bone,
          b.rest.rotation,
        ],
      ),
    );
  const resolvedIndexByBone: Map<AutoMovieHumanoidBone, number> = new Map(
    topology.reachableBones.map(
      (
        bone: AutoMovieHumanoidBone,
        index: number,
      ): [AutoMovieHumanoidBone, number] => [bone, index],
    ),
  );
  const rollHelpers: readonly {
    bone: THREE.Object3D;
    helper: IAutoMovieSkinRollHelper;
    sourceIndex: number;
    sourceRestLocal: IAutoMovieQuaternion;
  }[] = (target.rollHelpers ?? []).flatMap(({ bone, helper }) => {
    const sourceIndex: number | undefined = resolvedIndexByBone.get(
      helper.source,
    );
    const sourceRestLocal: IAutoMovieQuaternion | undefined =
      restRotationByBone.get(helper.source);
    if (sourceIndex === undefined || sourceRestLocal === undefined) return [];
    return [{ bone, helper, sourceIndex, sourceRestLocal }];
  });
  // The drivers read and the twist helpers compose their sources' clinical
  // angles through the same axes and rest frames as the engine's skin.
  const follow: (pose: IAutoMoviePose) => IAutoMoviePose =
    AutoMovieEngineKinematics.prepareResolveHelperFollow(
      skeleton,
      jointAxes,
      restFrames,
    );
  const axes: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>> =
    AutoMovieEngineKinematics.skeletonJointAxes(skeleton, jointAxes);
  const helperLocals: (
    pose: Pick<IAutoMoviePose, "helpers">,
    posed?: readonly IAutoMovieResolvedBone[],
  ) => readonly Pick<
    IAutoMovieTransform,
    "translation" | "rotation" | "scale"
  >[] = AutoMovieEngineSkinning.prepareHelperLocals(
    skeleton.helpers ?? [],
    (skeleton.helpers ?? []).length === 0
      ? undefined
      : resolve({ skeleton: skeleton.id, root: null, joints: [] }),
    axes,
  );
  const helperObjects: readonly {
    frame: THREE.Object3D | undefined;
    skin: THREE.Object3D | undefined;
  }[] = (skeleton.helpers ?? []).map((helper: IAutoMovieHelperBone) => {
    const frame: THREE.Object3D | undefined = target.helpers?.get(helper.bone);
    return {
      frame,
      skin: frame === undefined ? undefined : readHelperSkinBone(frame),
    };
  });
  const morphs: IPreparedPoseMorph[] = [];
  const contacts: ReturnType<IContactBinding>[] = [];

  target.object.traverse((object: IContactMesh): void => {
    const bind: IContactBinding | null | undefined = object[CONTACT_BINDING];
    if (bind !== undefined) {
      if (bind !== null) contacts.push(bind(axes));
      return;
    }
    const drivers:
      | readonly Pick<IAutoMovieMeshMorphTarget, "name" | "driver">[]
      | null = morphTargetDriversOf(object);
    if (drivers === null || !isMesh(object)) return;
    const mesh: THREE.Mesh = object;
    if (
      mesh.morphTargetDictionary === undefined ||
      mesh.morphTargetInfluences === undefined
    )
      return;
    const dictionary = mesh.morphTargetDictionary;
    morphs.push({
      mesh,
      indices: drivers.map((driver) => dictionary[driver.name]),
      read: AutoMovieEngineSkinning.prepareMorphTargetWeights(drivers),
    });
  });

  return (
    applied: IAutoMoviePose,
    onContact?: Parameters<IAutoMovieRenderModelInstance["applyPose"]>[1],
  ): AutoMovieHumanoidBone[] => {
    const pose: IAutoMoviePose = follow(applied);
    const resolved: readonly IAutoMovieResolvedBone[] = resolve(pose);
    for (const [index, r] of resolved.entries()) {
      const bone = bones[index]!.object;
      if (bone === undefined) continue;
      bone.quaternion.set(
        r.localRotation.x,
        r.localRotation.y,
        r.localRotation.z,
        r.localRotation.w,
      );
    }
    for (const { bone, helper, sourceIndex, sourceRestLocal } of rollHelpers) {
      const source = resolved[sourceIndex];
      if (source === undefined) continue;
      const local: IAutoMovieQuaternion =
        AutoMovieEngineSkinning.resolveRollHelperRotation(
          sourceRestLocal,
          source.localRotation,
          helper,
        );
      bone.quaternion.set(local.x, local.y, local.z, local.w);
    }
    if (helperObjects.length !== 0) {
      const locals: readonly Pick<
        IAutoMovieTransform,
        "translation" | "rotation" | "scale"
      >[] = helperLocals(pose, resolved);
      for (const [index, { frame, skin }] of helperObjects.entries()) {
        const local = locals[index];
        if (frame === undefined || local === undefined) continue;
        frame.position.set(
          local.translation.x,
          local.translation.y,
          local.translation.z,
        );
        frame.quaternion.set(
          local.rotation.x,
          local.rotation.y,
          local.rotation.z,
          local.rotation.w,
        );
        // The skin scales along the helper's posed axes; its children ride
        // the unscaled frame.
        skin?.scale.set(local.scale.x, local.scale.y, local.scale.z);
      }
    }
    for (const { mesh, indices, read } of morphs) {
      const influences = mesh.morphTargetInfluences;
      if (influences === undefined) continue;
      const weights = read(pose);
      for (const [at, index] of indices.entries()) {
        const weight = weights[at];
        if (weight !== undefined && index !== undefined)
          influences[index] = weight;
      }
    }

    for (const contact of contacts) contact(pose, resolved, onContact);

    // Bones and correctives moved: culling, shadows and picking use this pose.
    invalidateSkinnedPose(target.object);

    // A null root puts the actor at its staged base. Root scale is excluded
    // because the resolved bone transforms use rotation and translation only.
    const root: IAutoMovieTransform = pose.root ?? POSE_IDENTITY_ROOT;
    applySceneObjectTransform(target.object, {
      ...root,
      scale: POSE_UNIT_SCALE,
    });
    return [...skipped];
  };
}
