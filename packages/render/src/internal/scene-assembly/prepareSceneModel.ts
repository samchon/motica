import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinHelperBone,
  AutoMovieSkinJoint,
  IAutoMovieGeometry,
  IAutoMovieJointAxes,
  IAutoMovieMaterial,
  IAutoMovieMesh,
  IAutoMovieMeshMorphTarget,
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
import type { IAutoMovieRenderTextureResolver } from "../../scene/IAutoMovieRenderTextureResolver";
import { bindCollisionAssembly } from "../collision-inspection/bindCollisionAssembly";
import { INSPECTION_IDENTITY_KEY } from "../inspection-identity/INSPECTION_IDENTITY_KEY";
import { buildRenderMaterial } from "../material-textures/buildRenderMaterial";
import { createDefaultRenderMaterial } from "../material-textures/createDefaultRenderMaterial";
import type { IPreparedRenderContact } from "../skeletal-pose/IPreparedRenderContact";
import { prepareRenderContact } from "../skeletal-pose/prepareRenderContact";
import { PosedSkinnedMesh } from "../skeletal-pose/PosedSkinnedMesh";
import { applyDualQuaternionSkinning } from "../skeletal-pose/applyDualQuaternionSkinning";
import { applySceneObjectTransform } from "../skeletal-pose/applySceneObjectTransform";
import { prepareApplyPose } from "../skeletal-pose/prepareApplyPose";
import { applyReliefWeightShading } from "../surface-shaders/applyReliefWeightShading";
import { isAutoMovieSkinnedMesh } from "../three-kinds/isAutoMovieSkinnedMesh";
import { carriesVisemeTargets } from "./carriesVisemeTargets";
import { attachMorphRegionMesh } from "./attachMorphRegionMesh";
import { buildGeometry } from "./buildGeometry";
import { buildSkeletonHelperBones } from "./buildSkeletonHelperBones";
import { buildSkinSkeleton } from "./buildSkinSkeleton";
import { listDrivenMorphTargets } from "./listDrivenMorphTargets";
import { splitMeshMorphRegions } from "./splitMeshMorphRegions";

/**
 * Prepare an immutable render model template whose geometries, bind buffers,
 * morph deltas and materials are constructed once and shared across any number
 * of independent posed instances (#3183).
 */
export function prepareSceneModel(
  model: IAutoMovieModel,
  resolveTexture?: IAutoMovieRenderTextureResolver,
): IAutoMovieRenderPreparedModel {
  const sharedGeometries: THREE.BufferGeometry[] = [];
  const sharedMaterials: THREE.Material[] = [];

  const definitions: Map<string, IAutoMovieMaterial> = new Map(
    model.materials.map(
      (m: IAutoMovieMaterial): [string, IAutoMovieMaterial] => [m.id, m],
    ),
  );
  const materialCache: Map<string, THREE.MeshStandardMaterial> = new Map();

  const templates: IPreparedPartTemplate[] = [];
  try {
    for (const part of model.parts) {
      const skin: IAutoMovieMeshSkin | null =
        part.attachedBone === null && part.geometry.type === "mesh"
          ? part.geometry.mesh.skin
          : null;
      // A skin draws its morph targets on regional pieces, the first of which
      // is the part's own mesh, as buildSceneModel does.
      const pieces: IAutoMovieMesh[] =
        skin !== null && part.geometry.type === "mesh"
          ? splitMeshMorphRegions(part.geometry.mesh)
          : [];
      const drawnGeometry: IAutoMovieGeometry =
        pieces.length > 1 ? { type: "mesh", mesh: pieces[0]! } : part.geometry;
      const geo: THREE.BufferGeometry = buildGeometry(drawnGeometry);
      sharedGeometries.push(geo);
      const regions: IPreparedRegionTemplate[] = pieces
        .slice(1)
        .map((piece: IAutoMovieMesh): IPreparedRegionTemplate => {
          const geometry: THREE.BufferGeometry = buildGeometry({
            type: "mesh",
            mesh: piece,
          });
          sharedGeometries.push(geometry);
          return { geometry, driven: listDrivenMorphTargets(piece.targets) };
        });
      const colored: boolean = geo.hasAttribute("color");
      const weighted: boolean = geo.hasAttribute("reliefWeight");
      const dualQuaternion: boolean = skin?.method === "dual-quaternion";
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
      templates.push({
        part,
        contact:
          skin !== null &&
          model.skeleton !== null &&
          part.geometry.type === "mesh" &&
          (part.geometry.mesh.contact !== undefined ||
            part.geometry.mesh.skin?.strain !== undefined)
            ? prepareRenderContact(part.geometry.mesh, model.skeleton, [
                geo,
                ...regions.map(
                  (region: IPreparedRegionTemplate): THREE.BufferGeometry =>
                    region.geometry,
                ),
              ])
            : undefined,
        geometry: geo,
        material: mat,
        skin,
        dualQuaternion,
        driven: listDrivenMorphTargets(
          drawnGeometry.type === "mesh"
            ? drawnGeometry.mesh.targets
            : undefined,
        ),
        regions,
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
      const ownedContactGeometries: THREE.BufferGeometry[] = [];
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
      const skeletonHelpers: Map<AutoMovieSkinHelperBone, THREE.Bone> =
        buildSkeletonHelperBones(model.skeleton?.helpers ?? [], bones);

      const helperBones: Map<
        string,
        { bone: THREE.Bone; helper: IAutoMovieSkinRollHelper }
      > = new Map();
      const rollHelpers: IAutoMovieRenderRollHelper[] = [];
      for (const tpl of templates) {
        if (tpl.skin === null) continue;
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

      try {
        for (const tpl of templates) {
          const mesh: THREE.Mesh | PosedSkinnedMesh =
            tpl.skin !== null
              ? new PosedSkinnedMesh(
                  tpl.geometry,
                  tpl.material,
                  tpl.skin.method ?? "linear",
                )
              : new THREE.Mesh(tpl.geometry, tpl.material);
          mesh.visible = tpl.material.visible;
          mesh.name = tpl.part.name ?? tpl.part.id;
          if (mesh.name !== tpl.part.id)
            mesh.userData[INSPECTION_IDENTITY_KEY] = tpl.part.id;
          parts.set(tpl.part.id, mesh);
          if (tpl.driven.length !== 0)
            mesh.userData.automovieMorphTargetDrivers = tpl.driven;
          if (tpl.part.transform !== null)
            applySceneObjectTransform(mesh, tpl.part.transform);

          if (isAutoMovieSkinnedMesh(mesh) && tpl.skin !== null) {
            const palette: string = `${tpl.dualQuaternion}:${JSON.stringify(tpl.skin.joints)}`;
            let skeleton: THREE.Skeleton | undefined = skeletons.get(palette);
            if (skeleton === undefined) {
              const jointBones: THREE.Bone[] = tpl.skin.joints.map(
                (joint: AutoMovieSkinJoint): THREE.Bone => {
                  const bone: THREE.Bone | undefined =
                    bones.get(joint as AutoMovieHumanoidBone) ??
                    skeletonHelpers.get(joint as AutoMovieSkinHelperBone) ??
                    helperBones.get(joint)?.bone;
                  if (bone === undefined)
                    throw new Error(
                      `part "${tpl.part.id}" skin references missing bone "${joint}"`,
                    );
                  return bone;
                },
              );
              skeleton = buildSkinSkeleton(jointBones, tpl.dualQuaternion);
              skeletons.set(palette, skeleton);
              ownedSkeletons.push(skeleton);
            }
            group.add(mesh);
            mesh.updateMatrixWorld(true);
            mesh.bind(skeleton, mesh.matrixWorld);
            const skinned: PosedSkinnedMesh[] = [
              mesh,
              ...tpl.regions.map(
                (region: IPreparedRegionTemplate): PosedSkinnedMesh =>
                  attachMorphRegionMesh(mesh, region.geometry, region.driven),
              ),
            ];
            tpl.contact?.(skinned, ownedContactGeometries);
            for (const drawn of skinned) {
              if (!tpl.dualQuaternion) continue;
              const depth: THREE.MeshDepthMaterial =
                new THREE.MeshDepthMaterial();
              const distance: THREE.MeshDistanceMaterial =
                new THREE.MeshDistanceMaterial();
              applyDualQuaternionSkinning(depth);
              applyDualQuaternionSkinning(distance);
              ownedShadowMaterials.push(depth, distance);
              drawn.customDepthMaterial = depth;
              drawn.customDistanceMaterial = distance;
              drawn.userData.automovieDualQuaternionSkinning = true;
            }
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
      } catch (error: unknown) {
        for (const geo of ownedContactGeometries) geo.dispose();
        for (const mat of ownedShadowMaterials) mat.dispose();
        for (const skel of ownedSkeletons) skel.dispose();
        throw error;
      }

      if (model.skeleton === null) bindCollisionAssembly(group, parts.values());

      const built: IAutoMovieRenderModelObject = {
        object: group,
        bones,
        parts,
        ...(skeletonHelpers.size === 0 ? {} : { helpers: skeletonHelpers }),
        ...(rollHelpers.length === 0 ? {} : { rollHelpers }),
        ...(model.lookAt === undefined ? {} : { lookAt: model.lookAt }),
        ...((model.expressionJoints?.length ?? 0) === 0
          ? {}
          : { expressionJoints: model.expressionJoints }),
        ...((model.visemeJoints?.length ?? 0) === 0
          ? {}
          : { visemeJoints: model.visemeJoints }),
        ...(carriesVisemeTargets(model) ? { visemeTargets: true } : {}),
      };

      const applyFn: IAutoMovieRenderModelInstance["applyPose"] | null =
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
        applyPose(
          pose: IAutoMoviePose,
          onContact?: Parameters<IAutoMovieRenderModelInstance["applyPose"]>[1],
        ): AutoMovieHumanoidBone[] {
          if (instanceDisposed)
            throw new Error("IAutoMovieRenderModelInstance has been disposed");
          if (applyFn === null)
            throw new Error(
              `model "${model.id}" has no skeleton to apply a pose to`,
            );
          return applyFn(pose, onContact);
        },
        dispose(): void {
          if (instanceDisposed) return;
          instanceDisposed = true;
          liveInstances.delete(instance);
          group.removeFromParent();
          for (const geo of ownedContactGeometries) geo.dispose();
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
  readonly contact: IPreparedRenderContact | undefined;
  readonly part: IAutoMovieModelPart;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.MeshStandardMaterial;
  readonly skin: IAutoMovieMeshSkin | null;
  readonly dualQuaternion: boolean;
  readonly driven: readonly Pick<
    IAutoMovieMeshMorphTarget,
    "name" | "driver"
  >[];
  readonly regions: readonly IPreparedRegionTemplate[];
}

interface IPreparedRegionTemplate {
  readonly geometry: THREE.BufferGeometry;
  readonly driven: readonly Pick<
    IAutoMovieMeshMorphTarget,
    "name" | "driver"
  >[];
}
