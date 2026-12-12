import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinJoint,
  IAutoMovieGeometryError,
  IAutoMovieJointAxes,
  IAutoMovieMaterial,
  IAutoMovieMeshMorphTarget,
  IAutoMovieMeshPartSkin,
  IAutoMovieMeshSkin,
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMoviePose,
  IAutoMovieRestFrame,
  IAutoMovieSkinRollHelper,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderModelInstance } from "../../scene/IAutoMovieRenderModelInstance";
import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import type { IAutoMovieRenderPreparedModel } from "../../scene/IAutoMovieRenderPreparedModel";
import type { IAutoMovieRenderRollHelper } from "../../scene/IAutoMovieRenderRollHelper";
import type { AutoMovieRenderTextureResolver } from "../../scene/AutoMovieRenderTextureResolver";
import { bindCollisionAssembly } from "../collision-inspection/bindCollisionAssembly";
import { INSPECTION_IDENTITY_KEY } from "../inspection-identity/INSPECTION_IDENTITY_KEY";
import { buildRenderMaterial } from "../material-textures/buildRenderMaterial";
import { createDefaultRenderMaterial } from "../material-textures/createDefaultRenderMaterial";
import { PosedSkinnedMesh } from "../skeletal-pose/PosedSkinnedMesh";
import { applyDualQuaternionSkinning } from "../skeletal-pose/applyDualQuaternionSkinning";
import { applySceneObjectTransform } from "../skeletal-pose/applySceneObjectTransform";
import { prepareApplyPose } from "../skeletal-pose/prepareApplyPose";
import { applyReliefWeightShading } from "../surface-shaders/applyReliefWeightShading";
import { isSkinnedMesh } from "../three-kinds/isSkinnedMesh";
import type { IPartSkinBinding } from "./IPartSkinBinding";
import { bindPartSkins } from "./bindPartSkins";
import { buildGeometry } from "./buildGeometry";
import { placeUndrawnModelPart } from "./placeUndrawnModelPart";

/**
 * Prepare an immutable render model template whose geometries, bind buffers,
 * morph deltas and materials are constructed once and shared across any number
 * of independent posed instances (#3183).
 *
 * Each instance builds its own bones, skeletons and shadow materials. A part
 * skin binds to that instance's joint parts by {@link bindPartSkins}, as in
 * {@link buildSceneModel}.
 */
export function prepareSceneModel(
  model: IAutoMovieModel,
  resolveTexture?: AutoMovieRenderTextureResolver,
): IAutoMovieRenderPreparedModel {
  const sharedGeometries: THREE.BufferGeometry[] = [];
  const sharedMaterials: THREE.Material[] = [];

  const definitions: Map<string, IAutoMovieMaterial> = new Map(
    model.materials.map(
      (m: IAutoMovieMaterial): [string, IAutoMovieMaterial] => [m.id, m],
    ),
  );
  const materialCache: Map<string, THREE.MeshStandardMaterial> = new Map();

  const templates: (IPreparedPartTemplate | IUndrawnPartTemplate)[] = [];
  const geometryFindings: Map<string, readonly IAutoMovieGeometryError[]> = new Map();
  try {
    for (const part of model.parts) {
      const built: ReturnType<typeof buildGeometry> = buildGeometry(part.geometry);
      const findings: readonly IAutoMovieGeometryError[] = [...(built.success ? [] : built.errors), ...(built.warnings ?? [])];
      if (findings.length !== 0) geometryFindings.set(part.id, findings);
      if (built.value === null) {
        templates.push({ part, geometry: null });
        continue;
      }
      const geo: THREE.BufferGeometry = built.value;
      sharedGeometries.push(geo);
      const colored: boolean = geo.hasAttribute("color");
      const weighted: boolean = geo.hasAttribute("reliefWeight");
      const skin: IAutoMovieMeshSkin | null =
        part.attachedBone === null && part.geometry.type === "mesh"
          ? part.geometry.mesh.skin
          : null;
      const partSkin: IAutoMovieMeshPartSkin | undefined =
        part.attachedBone === null && part.geometry.type === "mesh"
          ? part.geometry.mesh.partSkin
          : undefined;
      const dualQuaternion: boolean =
        (skin ?? partSkin)?.method === "dual-quaternion";
      const definition: IAutoMovieMaterial | undefined =
        part.material === null ? undefined : definitions.get(part.material);
      const cacheKey: string = `${part.material ?? "__default__"}|c=${colored ? 1 : 0}|w=${weighted ? 1 : 0}|dq=${dualQuaternion ? 1 : 0}`;
      let mat: THREE.MeshStandardMaterial | undefined =
        materialCache.get(cacheKey);
      if (mat === undefined) {
        if (definition === undefined) {
          mat = createDefaultRenderMaterial();
          mat.vertexColors = colored;
          if (dualQuaternion) applyDualQuaternionSkinning(mat);
        } else {
          mat = buildRenderMaterial(definition, resolveTexture);
          mat.vertexColors = colored;
          if (weighted && mat.normalMap !== null) applyReliefWeightShading(mat);
          if (dualQuaternion) applyDualQuaternionSkinning(mat);
        }
        materialCache.set(cacheKey, mat);
        sharedMaterials.push(mat);
      }
      const driven: Pick<IAutoMovieMeshMorphTarget, "name" | "driver">[] =
        part.geometry.type === "mesh"
          ? (part.geometry.mesh.targets ?? [])
              .filter(
                (t: IAutoMovieMeshMorphTarget): boolean =>
                  t.driver !== undefined && t.driver !== null,
              )
              .map((t: IAutoMovieMeshMorphTarget) => ({
                name: t.name,
                driver: t.driver,
              }))
          : [];
      templates.push({
        part,
        geometry: geo,
        material: mat,
        skin,
        partSkin,
        dualQuaternion,
        driven,
      });
    }
  } catch (error: unknown) {
    for (const geo of sharedGeometries) geo.dispose();
    for (const mat of sharedMaterials) mat.dispose();
    throw error;
  }

  let disposed: boolean = false;
  const liveInstances: Set<IAutoMovieRenderModelInstance> = new Set();

  return {
    ...(geometryFindings.size === 0 ? {} : { geometryFindings }),
    get id(): string {
      return model.id;
    },
    get disposed(): boolean {
      return disposed;
    },
    get liveInstanceCount(): number {
      return liveInstances.size;
    },
    instantiate(
      jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
      restFrames?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>>,
    ): IAutoMovieRenderModelInstance {
      if (disposed)
        throw new Error(
          `IAutoMovieRenderPreparedModel "${model.id}" has been disposed`,
        );
      const ownedSkeletons: THREE.Skeleton[] = [];
      const ownedShadowMaterials: THREE.Material[] = [];

      const group: THREE.Group = new THREE.Group();
      group.name = model.name ?? model.id;
      if (group.name !== model.id)
        group.userData[INSPECTION_IDENTITY_KEY] = model.id;

      const bones: Map<AutoMovieHumanoidBone, THREE.Bone> = new Map();
      if (model.skeleton !== null) {
        for (const b of model.skeleton.bones) {
          const bone: THREE.Bone = new THREE.Bone();
          bone.name = b.bone;
          bone.position.set(
            b.rest.translation.x,
            b.rest.translation.y,
            b.rest.translation.z,
          );
          bone.quaternion.set(
            b.rest.rotation.x,
            b.rest.rotation.y,
            b.rest.rotation.z,
            b.rest.rotation.w,
          );
          bones.set(b.bone, bone);
        }
        for (const b of model.skeleton.bones) {
          const bone: THREE.Bone = bones.get(b.bone)!;
          const parent: THREE.Bone | undefined =
            b.parent !== null ? bones.get(b.parent) : undefined;
          (parent ?? group).add(bone);
        }
      }

      const helperBones: Map<
        string,
        { bone: THREE.Bone; helper: IAutoMovieSkinRollHelper }
      > = new Map();
      const rollHelpers: IAutoMovieRenderRollHelper[] = [];
      for (const tpl of templates) {
        if (tpl.geometry === null || tpl.skin === null) continue;
        for (const helper of tpl.skin.rollHelpers ?? []) {
          if (helperBones.has(helper.name)) continue;
          const parentBone: THREE.Bone | undefined = bones.get(helper.parent);
          if (parentBone === undefined)
            throw new Error(
              `part "${tpl.part.id}" roll helper "${helper.name}" references missing parent bone "${helper.parent}"`,
            );
          const bone: THREE.Bone = new THREE.Bone();
          bone.name = helper.name;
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
          parentBone.add(bone);
          helperBones.set(helper.name, { bone, helper });
          rollHelpers.push({ bone, helper });
        }
      }

      group.updateMatrixWorld(true);
      const skeletons: Map<string, THREE.Skeleton> = new Map();
      const parts: Map<string, THREE.Object3D> = new Map();
      const partSkins: IPartSkinBinding[] = [];

      try {
        for (const tpl of templates) {
          if (tpl.geometry === null) {
            placeUndrawnModelPart(tpl.part, group, bones, parts, geometryFindings.get(tpl.part.id) ?? []);
            continue;
          }
          const deformation:
            | IAutoMovieMeshSkin
            | IAutoMovieMeshPartSkin
            | undefined = tpl.skin ?? tpl.partSkin;
          const mesh: THREE.Mesh | PosedSkinnedMesh =
            deformation !== undefined
              ? new PosedSkinnedMesh(
                  tpl.geometry,
                  tpl.material,
                  deformation.method ?? "linear",
                )
              : new THREE.Mesh(tpl.geometry, tpl.material);
          if (tpl.dualQuaternion) {
            const depth: THREE.MeshDepthMaterial =
              new THREE.MeshDepthMaterial();
            const distance: THREE.MeshDistanceMaterial =
              new THREE.MeshDistanceMaterial();
            applyDualQuaternionSkinning(depth);
            applyDualQuaternionSkinning(distance);
            ownedShadowMaterials.push(depth, distance);
            mesh.customDepthMaterial = depth;
            mesh.customDistanceMaterial = distance;
            mesh.userData.automovieDualQuaternionSkinning = true;
          }
          mesh.visible = tpl.material.visible;
          mesh.name = tpl.part.name ?? tpl.part.id;
          if (mesh.name !== tpl.part.id)
            mesh.userData[INSPECTION_IDENTITY_KEY] = tpl.part.id;
          parts.set(tpl.part.id, mesh);
          if (tpl.driven.length !== 0)
            mesh.userData.automovieMorphTargetDrivers = tpl.driven;
          if (tpl.part.transform !== null)
            applySceneObjectTransform(mesh, tpl.part.transform);

          if (isSkinnedMesh(mesh) && tpl.skin !== null) {
            const palette: string = JSON.stringify(tpl.skin.joints);
            let skeleton: THREE.Skeleton | undefined = skeletons.get(palette);
            if (skeleton === undefined) {
              const jointBones: THREE.Bone[] = tpl.skin.joints.map(
                (joint: AutoMovieSkinJoint): THREE.Bone => {
                  const bone: THREE.Bone | undefined =
                    bones.get(joint as AutoMovieHumanoidBone) ??
                    helperBones.get(joint)?.bone;
                  if (bone === undefined)
                    throw new Error(
                      `part "${tpl.part.id}" skin references missing bone "${joint}"`,
                    );
                  return bone;
                },
              );
              skeleton = new THREE.Skeleton(jointBones);
              skeletons.set(palette, skeleton);
              ownedSkeletons.push(skeleton);
            }
            group.add(mesh);
            mesh.updateMatrixWorld(true);
            mesh.bind(skeleton, mesh.matrixWorld);
          } else if (isSkinnedMesh(mesh) && tpl.partSkin !== undefined) {
            // Its joints are parts, bound once every part is built and placed.
            group.add(mesh);
            partSkins.push({ part: tpl.part.id, mesh, skin: tpl.partSkin });
          } else if (tpl.part.attachedBone !== null) {
            const parentBone: THREE.Bone | undefined = bones.get(
              tpl.part.attachedBone,
            );
            if (parentBone === undefined)
              throw new Error(
                `part "${tpl.part.id}" attachedBone references missing bone "${tpl.part.attachedBone}"`,
              );
            parentBone.add(mesh);
          } else {
            group.add(mesh);
          }
        }
        bindPartSkins(
          group,
          parts,
          partSkins,
          (skeleton: THREE.Skeleton): THREE.Skeleton => {
            ownedSkeletons.push(skeleton);
            return skeleton;
          },
        );
      } catch (error: unknown) {
        for (const mat of ownedShadowMaterials) mat.dispose();
        for (const skel of ownedSkeletons) skel.dispose();
        throw error;
      }

      if (model.skeleton === null) bindCollisionAssembly(group, parts.values());

      const built: IAutoMovieRenderModelObject = {
        object: group,
        bones,
        parts,
        ...(geometryFindings.size === 0 ? {} : { geometryFindings }),
        ...(rollHelpers.length === 0 ? {} : { rollHelpers }),
        ...(model.lookAt === undefined ? {} : { lookAt: model.lookAt }),
      };

      const applyFn:
        | ((pose: IAutoMoviePose) => AutoMovieHumanoidBone[])
        | null =
        model.skeleton === null
          ? null
          : prepareApplyPose(built, model.skeleton, jointAxes, restFrames);

      let instanceDisposed: boolean = false;
      const instance: IAutoMovieRenderModelInstance = {
        get model(): IAutoMovieRenderModelObject {
          if (instanceDisposed)
            throw new Error("IAutoMovieRenderModelInstance has been disposed");
          return built;
        },
        get disposed(): boolean {
          return instanceDisposed;
        },
        applyPose(pose: IAutoMoviePose): AutoMovieHumanoidBone[] {
          if (instanceDisposed)
            throw new Error("IAutoMovieRenderModelInstance has been disposed");
          if (applyFn === null)
            throw new Error(
              `model "${model.id}" has no skeleton to apply a pose to`,
            );
          return applyFn(pose);
        },
        dispose(): void {
          if (instanceDisposed) return;
          instanceDisposed = true;
          liveInstances.delete(instance);
          group.removeFromParent();
          for (const mat of ownedShadowMaterials) mat.dispose();
          for (const skel of ownedSkeletons) skel.dispose();
        },
      };
      liveInstances.add(instance);
      return instance;
    },
    dispose(force: boolean = false): void {
      if (disposed) return;
      if (liveInstances.size > 0 && !force)
        throw new Error(
          `cannot dispose prepared model "${model.id}" while ${liveInstances.size} instance(s) remain live`,
        );
      for (const inst of [...liveInstances]) inst.dispose();
      disposed = true;
      for (const geo of sharedGeometries) geo.dispose();
      for (const mat of sharedMaterials) mat.dispose();
    },
  };
}

interface IPreparedPartTemplate {
  readonly part: IAutoMovieModelPart;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.MeshStandardMaterial;
  readonly skin: IAutoMovieMeshSkin | null;
  readonly partSkin: IAutoMovieMeshPartSkin | undefined;
  readonly dualQuaternion: boolean;
  readonly driven: readonly Pick<IAutoMovieMeshMorphTarget, "name" | "driver">[];
}

/** An authored placement whose geometry preparation yielded no surface. */
interface IUndrawnPartTemplate {
  part: IAutoMovieModelPart;
  geometry: null;
}
