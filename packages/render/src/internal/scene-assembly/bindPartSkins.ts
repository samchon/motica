import type { IAutoMovieTransform } from "@automovie/interface";
import * as THREE from "three";

import type { IPartSkinBinding } from "./IPartSkinBinding";

/**
 * Bind each part-skinned mesh of a built model to its joint parts.
 *
 * Every part must already be built and placed under `group`. A joint part
 * carries one stand-in `THREE.Bone`, named by its part id, at identity under
 * the part's object, so the bone's world is the part's however a writer moves
 * the part. A skin's inverse binds are its stored `binds` in the build's frame,
 * `inverse(groupWorld · B_j)`, and the mesh binds at its built placement, so
 * the GPU draws `Σ w·P_j(t)·B_j⁻¹` of the rest vertex whatever pose the model
 * was built at. Meshes with the same joints and binds share one skeleton and
 * bone texture. Each bound mesh is flagged (`readPartSkin`), and the group's
 * world matrices are current on return.
 *
 * @param group The model's group.
 * @param parts The built parts by id.
 * @param skins The part-skinned meshes, in part order.
 * @param own Registers each new skeleton with the builder's owner.
 * @throws {Error} For a joint naming no built part.
 */
export function bindPartSkins(
  group: THREE.Object3D,
  parts: ReadonlyMap<string, THREE.Object3D>,
  skins: readonly IPartSkinBinding[],
  own: (skeleton: THREE.Skeleton) => THREE.Skeleton,
): void {
  if (skins.length === 0) return;
  group.updateMatrixWorld(true);
  const proxies: Map<string, THREE.Bone> = new Map();
  const skeletons: Map<string, THREE.Skeleton> = new Map();
  for (const { part, mesh, skin } of skins) {
    const key: string = JSON.stringify([skin.joints, skin.binds]);
    let skeleton: THREE.Skeleton | undefined = skeletons.get(key);
    if (skeleton === undefined) {
      const bones: THREE.Bone[] = skin.joints.map(
        (joint: string): THREE.Bone => {
          let bone: THREE.Bone | undefined = proxies.get(joint);
          if (bone !== undefined) return bone;
          const carrier: THREE.Object3D | undefined = parts.get(joint);
          if (carrier === undefined)
            throw new Error(
              `part "${part}" part skin references missing part "${joint}"`,
            );
          bone = new THREE.Bone();
          bone.name = joint;
          carrier.add(bone);
          // At identity under its part, whose world matrix is current.
          bone.updateMatrixWorld();
          proxies.set(joint, bone);
          return bone;
        },
      );
      const inverses: THREE.Matrix4[] = skin.binds.map(
        (bind: IAutoMovieTransform): THREE.Matrix4 =>
          new THREE.Matrix4()
            .compose(
              new THREE.Vector3(
                bind.translation.x,
                bind.translation.y,
                bind.translation.z,
              ),
              new THREE.Quaternion(
                bind.rotation.x,
                bind.rotation.y,
                bind.rotation.z,
                bind.rotation.w,
              ),
              new THREE.Vector3(bind.scale.x, bind.scale.y, bind.scale.z),
            )
            .premultiply(group.matrixWorld)
            .invert(),
      );
      skeleton = own(new THREE.Skeleton(bones, inverses));
      skeletons.set(key, skeleton);
    }
    mesh.bind(skeleton, mesh.matrixWorld);
    mesh.userData.automoviePartSkin = true;
  }
}
