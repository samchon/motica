import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinHelperBone,
  IAutoMovieHelperBone,
} from "@automovie/interface";
import * as THREE from "three";

/**
 * Build the bones of a skeleton's helpers, {@link IAutoMovieSkeleton.helpers},
 * each at its rest frame under its parent bone or an earlier helper.
 *
 * Rest scale is ignored, as it is for a humanoid bone. A helper whose parent is
 * neither throws, the class of a skin naming a missing bone (#1106): model
 * validation refuses that order, and a root-parented helper would render its
 * vertices frozen at the origin.
 *
 * Each helper's frame carries a stretch bone, a child at its origin that
 * takes the helper's posed scale alone (`readHelperSkinBone`): the skin rides
 * it, scaled along the helper's axes about its origin, while the helper's own
 * children ride the unscaled frame, as the engine skins them.
 *
 * @param helpers The skeleton's helpers, parents before children.
 * @param bones The model's humanoid bones.
 * @returns The helper bones by name, in `helpers` order.
 */
export function buildSkeletonHelperBones(
  helpers: readonly IAutoMovieHelperBone[],
  bones: ReadonlyMap<AutoMovieHumanoidBone, THREE.Bone>,
): Map<AutoMovieSkinHelperBone, THREE.Bone> {
  const built: Map<AutoMovieSkinHelperBone, THREE.Bone> = new Map();
  for (const helper of helpers) {
    const parent: THREE.Bone | undefined =
      bones.get(helper.parent as AutoMovieHumanoidBone) ??
      built.get(helper.parent as AutoMovieSkinHelperBone);
    if (parent === undefined)
      throw new Error(
        `skeleton helper "${helper.bone}" references missing parent "${helper.parent}"`,
      );
    const bone: THREE.Bone = new THREE.Bone();
    bone.name = helper.bone;
    bone.position.set(
      helper.rest.translation.x,
      helper.rest.translation.y,
      helper.rest.translation.z,
    );
    bone.quaternion.set(
      helper.rest.rotation.x,
      helper.rest.rotation.y,
      helper.rest.rotation.z,
      helper.rest.rotation.w,
    );
    const skin: THREE.Bone = new THREE.Bone();
    skin.name = helper.bone;
    skin.userData.automovieHelperSkin = true;
    bone.add(skin);
    parent.add(bone);
    built.set(helper.bone, bone);
  }
  return built;
}
