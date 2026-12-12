import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinHelperBone,
  AutoMovieSkinJoint,
  IAutoMovieGeometry,
  IAutoMovieMaterial,
  IAutoMovieMesh,
  IAutoMovieMeshMorphTarget,
  IAutoMovieMeshSkin,
  IAutoMovieModel,
  IAutoMovieSkinRollHelper,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import type { IAutoMovieRenderRollHelper } from "../../scene/IAutoMovieRenderRollHelper";
import type { IAutoMovieRenderTextureResolver } from "../../scene/IAutoMovieRenderTextureResolver";
import { bindCollisionAssembly } from "../collision-inspection/bindCollisionAssembly";
import { INSPECTION_IDENTITY_KEY } from "../inspection-identity/INSPECTION_IDENTITY_KEY";
import { buildRenderMaterial } from "../material-textures/buildRenderMaterial";
import { createDefaultRenderMaterial } from "../material-textures/createDefaultRenderMaterial";
import { prepareRenderContact } from "../skeletal-pose/prepareRenderContact";
import { PosedSkinnedMesh } from "../skeletal-pose/PosedSkinnedMesh";
import { applyDualQuaternionSkinning } from "../skeletal-pose/applyDualQuaternionSkinning";
import { applySceneObjectTransform } from "../skeletal-pose/applySceneObjectTransform";
import type { IApplyMaterialWearResult } from "../surface-shaders/IApplyMaterialWearResult";
import { applyReliefWeightShading } from "../surface-shaders/applyReliefWeightShading";
import { applyWearShading } from "../surface-shaders/applyWearShading";
import { isAutoMovieSkinnedMesh } from "../three-kinds/isAutoMovieSkinnedMesh";
import { carriesVisemeTargets } from "./carriesVisemeTargets";
import type { IOwnedResource } from "./IOwnedResource";
import { attachMorphRegionMesh } from "./attachMorphRegionMesh";
import { buildGeometry } from "./buildGeometry";
import { buildSkeletonHelperBones } from "./buildSkeletonHelperBones";
import { buildSkinSkeleton } from "./buildSkinSkeleton";
import { constructOwnedSceneResources } from "./constructOwnedSceneResources";
import { listDrivenMorphTargets } from "./listDrivenMorphTargets";
import { splitMeshMorphRegions } from "./splitMeshMorphRegions";

/**
 * Build a renderable `three.js` object from an {@link IAutoMovieModel}.
 *
 * Constructs the bone hierarchy, then attaches each part. A rigid part is
 * parented to its `attachedBone` and rides that bone. A mesh with skin data
 * and no rigid attachment becomes a `THREE.SkinnedMesh` bound to the
 * skeleton. If both signals are present, `attachedBone` wins: the part is
 * treated as a rigid prop and its skin payload is ignored by the viewer. An
 * `attachedBone` the skeleton does not carry throws, the same class as a skin
 * referencing a missing bone (#1106): a silently root-parented prop renders
 * frozen at the origin while everything else looks right.
 *
 * A skin whose `method` is `"dual-quaternion"` takes a material variant with
 * the dual quaternion vertex patch, and its mesh casts shadows through its
 * own patched depth and distance materials, so the shadow deforms like the
 * surface; the mesh is flagged so guide passes patch the materials they swap
 * in. Every skinned part is an {@link PosedSkinnedMesh} of its
 * skin's method, so bounds, culling, raycasts and vertex queries read the
 * blend the shader draws. Parts with the same ordered joint slots share one
 * skeleton and bone texture within this model; each mesh retains its own bind
 * matrix and blend method. Separate model builds own independent skeletons
 * and pose state.
 *
 * A mesh's morph targets reach `morphTargetDictionary` by name, so
 * {@link applyExpression} drives them, and its driven targets are recorded on
 * the mesh for {@link applyPose}. A skinned part without a worn material draws
 * its targets on the pieces of {@link splitMeshMorphRegions}: the part's mesh
 * holds the first and each other piece is an unnamed child of it, bound the
 * same way by {@link attachMorphRegionMesh}, so `three.js` packs one morph
 * texture per region rather than one as large as the body.
 *
 * The returned `bones` map is what {@link applyPose} drives, and the model's
 * `lookAt` rides along so {@link AutoMovieRenderPlayer} can turn its eye
 * bones.
 *
 * `resolveTexture` is how a declared PBR finish gets its pixels, and it is
 * the host's to supply because this package performs no I/O: the caller
 * decodes the model's bindings first (an `AutoMovieRenderTextureCache` primes
 * them in one pass) and hands over an {@link IAutoMovieRenderTextureResolver}
 * that answers synchronously. Omitting it builds every material with its
 * scalar coefficients and no maps, which is exactly what a model declaring no
 * texture renders and what every pre-texture production still renders. The
 * resolver must answer with a texture object PER BINDING, because
 * {@link AutoMovieRenderMaterial.build} writes that binding's color space, UV
 * transform and sampler onto whatever it is given, and two slots sharing one
 * object would fight over one repeat. Every returned geometry and material is
 * registered as soon as it is acquired, before a later part, binding or
 * attachment can fail. Failure independently retires those owned objects,
 * including objects not yet attached to the group; successful return
 * transfers them to the caller. Texture wrappers stay with the resolver's
 * owner. A nested producer retires its own failed allocation. An anisotropic
 * rigid mesh without morph targets or normal maps receives native computed
 * tangents when its indexed normal/UV geometry supports them. Mapped and
 * deforming meshes retain their derivative frame: a rest tangent cannot
 * follow a morph or replace a transformed normal-map frame. This changes no
 * source arrays or material coefficients, is not a MikkTSpace bake guarantee
 * and leaves degenerate UVs on their existing fallback. Fully transparent,
 * non-transmissive parts stay hidden when a guide swaps materials. A part
 * whose material declares `wear` gets its own material instance and is drawn
 * non-indexed with its bind-pose feature edges, by
 * `AutoMovieRenderWearShading.apply`; disposing that material also disposes
 * its edge texture.
 */
export function buildSceneModel(
  model: IAutoMovieModel,
  resolveTexture?: IAutoMovieRenderTextureResolver,
): IAutoMovieRenderModelObject {
  return constructOwnedSceneResources(
    (
      own: <Resource extends IOwnedResource>(resource: Resource) => Resource,
    ): IAutoMovieRenderModelObject => {
      const group: THREE.Group<THREE.Object3DEventMap> = new THREE.Group();
      group.name = model.name ?? model.id;
      // The display name hides the stable id from the inspection path, so the
      // id rides along for patterns that address the model by identity.
      if (group.name !== model.id)
        group.userData[INSPECTION_IDENTITY_KEY] = model.id;

      const bones: Map<
        AutoMovieHumanoidBone,
        THREE.Bone<THREE.Object3DEventMap>
      > = new Map<AutoMovieHumanoidBone, THREE.Bone>();
      if (model.skeleton !== null) {
        for (const b of model.skeleton.bones) {
          const bone: THREE.Bone<THREE.Object3DEventMap> = new THREE.Bone();
          bone.name = b.bone;
          // Rig rest SCALE is ignored, the engine's pinned convention (#1052):
          // `resolvePose` composes rotation and translation only, and
          // `motionToClip` matches it ("rest scale ignored on both sides").
          // Applying it here would render every descendant at the accumulated
          // scale product while ground contact, collision, and framing measured
          // the unscaled body. Scale stays first-class on scene NODES and object
          // motions (#1049). This convention is about rig bones only.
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
          const bone: THREE.Bone<THREE.Object3DEventMap> = bones.get(b.bone)!;
          const parent: THREE.Bone<THREE.Object3DEventMap> | undefined =
            b.parent !== null ? bones.get(b.parent) : undefined;
          (parent ?? group).add(bone);
        }
      }
      const skeletonHelpers: Map<AutoMovieSkinHelperBone, THREE.Bone> =
        buildSkeletonHelperBones(model.skeleton?.helpers ?? [], bones);

      const helperBones: Map<
        string,
        {
          bone: THREE.Bone<THREE.Object3DEventMap>;
          helper: IAutoMovieSkinRollHelper;
        }
      > = new Map();
      const rollHelpers: IAutoMovieRenderRollHelper[] = [];
      for (const part of model.parts) {
        if (
          part.attachedBone !== null ||
          part.geometry.type !== "mesh" ||
          part.geometry.mesh.skin === null
        )
          continue;
        for (const helper of part.geometry.mesh.skin.rollHelpers ?? []) {
          if (helperBones.has(helper.name)) continue;
          const parentBone: THREE.Bone<THREE.Object3DEventMap> | undefined =
            bones.get(helper.parent);
          if (parentBone === undefined)
            throw new Error(
              `part "${part.id}" roll helper "${helper.name}" references missing parent bone "${helper.parent}"`,
            );
          const bone: THREE.Bone<THREE.Object3DEventMap> = new THREE.Bone();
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

      // Inverse binds depend on bone rest worlds, which no part changes.
      // Establish them once before adding any skin instead of revisiting the
      // growing part graph for every mesh.
      group.updateMatrixWorld(true);
      const skeletons: Map<string, THREE.Skeleton> = new Map();

      const definitions: Map<string, IAutoMovieMaterial> = new Map(
        model.materials.map(
          (m: IAutoMovieMaterial): [string, IAutoMovieMaterial] => [m.id, m],
        ),
      );
      const materials: Map<
        string,
        Map<string, THREE.MeshStandardMaterial>
      > = new Map<string, Map<string, THREE.MeshStandardMaterial>>();
      const parts: Map<
        string,
        THREE.Object3D<THREE.Object3DEventMap>
      > = new Map<string, THREE.Object3D>();
      for (const part of model.parts) {
        const skin: IAutoMovieMeshSkin | null =
          part.attachedBone === null && part.geometry.type === "mesh"
            ? part.geometry.mesh.skin
            : null;
        const dualQuaternion: boolean = skin?.method === "dual-quaternion";
        const definition: IAutoMovieMaterial | undefined =
          part.material === null ? undefined : definitions.get(part.material);
        // A skin draws its morph targets on regional pieces, the first of
        // which is the part's own mesh. A worn material keeps one geometry,
        // whose feature edges would otherwise trace the piece borders.
        const pieces: IAutoMovieMesh[] =
          skin !== null &&
          part.geometry.type === "mesh" &&
          definition?.wear === undefined
            ? splitMeshMorphRegions(part.geometry.mesh)
            : [];
        const drawnGeometry: IAutoMovieGeometry =
          pieces.length > 1
            ? { type: "mesh", mesh: pieces[0]! }
            : part.geometry;
        let geo: THREE.BufferGeometry<
          THREE.NormalBufferAttributes,
          THREE.BufferGeometryEventMap
        > = own(buildGeometry(drawnGeometry));
        const colored: boolean = geo.hasAttribute("color");
        // a mesh with relief weights takes its own variant, whose normal map's
        // slopes they scale; one without keeps the material as authored
        const weighted: boolean = geo.hasAttribute("reliefWeight");
        let mat: THREE.MeshStandardMaterial;
        if (definition === undefined) {
          mat = own(createDefaultRenderMaterial());
          mat.vertexColors = colored;
          if (dualQuaternion) applyDualQuaternionSkinning(mat);
        } else if (definition.wear !== undefined) {
          // A worn material reads this geometry's own feature edges, so each
          // part gets its own material and its non-indexed geometry.
          mat = own(buildRenderMaterial(definition, resolveTexture));
          mat.vertexColors = colored;
          if (weighted && mat.normalMap !== null) applyReliefWeightShading(mat);
          if (dualQuaternion) applyDualQuaternionSkinning(mat);
          const worn: IApplyMaterialWearResult = applyWearShading(
            geo,
            mat,
            definition.wear,
          );
          geo = own(worn.geometry);
          if (
            part.geometry.type === "mesh" &&
            (part.geometry.mesh.contact !== undefined ||
              part.geometry.mesh.skin?.strain !== undefined) &&
            part.geometry.mesh.indices !== null
          )
            geo.userData.automovieSourceVertices = Int32Array.from(
              part.geometry.mesh.indices,
            );
          own(worn.texture);

          // Only the material's compiled program reads the edge texture, so
          // whoever disposes the part's material releases it too.
          mat.addEventListener("dispose", (): void => worn.texture.dispose());
        } else {
          let variants: Map<string, THREE.MeshStandardMaterial> | undefined =
            materials.get(definition.id);
          if (variants === undefined) {
            variants = new Map();
            materials.set(definition.id, variants);
          }
          const key: string = `${colored}:${weighted}:${dualQuaternion}`;
          const cached: THREE.MeshStandardMaterial | undefined =
            variants.get(key);
          if (cached === undefined) {
            mat = own(buildRenderMaterial(definition, resolveTexture));
            mat.vertexColors = colored;
            if (weighted && mat.normalMap !== null)
              applyReliefWeightShading(mat);
            if (dualQuaternion) applyDualQuaternionSkinning(mat);
            variants.set(key, mat);
          } else mat = cached;
        }
        // A supplied tangent also changes normal-map projection. Keep mapped
        // and deforming meshes on their prior derivative frame, rather than
        // replacing transformed UVs or a moving morph with UV0 rest tangents.
        const morphed: boolean =
          part.geometry.type === "mesh" &&
          (part.geometry.mesh.targets?.length ?? 0) > 0;
        if (
          (definition?.anisotropy?.strength ?? 0) > 0 &&
          skin === null &&
          !morphed &&
          mat.normalMap === null &&
          geo.index !== null &&
          geo.hasAttribute("normal") &&
          geo.hasAttribute("uv")
        ) {
          geo.computeTangents();
          const tangent:
            | THREE.BufferAttribute
            | THREE.InterleavedBufferAttribute = geo.getAttribute("tangent");
          for (let k: number = 0; k < tangent.count; ++k) {
            const length: number = Math.hypot(
              tangent.getX(k),
              tangent.getY(k),
              tangent.getZ(k),
            );
            if (length === 0) {
              geo.deleteAttribute("tangent");
              break;
            }
          }
        }
        const mesh: THREE.Mesh<
          THREE.BufferGeometry<
            THREE.NormalBufferAttributes,
            THREE.BufferGeometryEventMap
          >,
          THREE.MeshStandardMaterial,
          THREE.Object3DEventMap
        > = skin !== null
          ? new PosedSkinnedMesh(geo, mat, skin.method ?? "linear")
          : new THREE.Mesh(geo, mat);
        mesh.visible = mat.visible;
        mesh.name = part.name ?? part.id;
        if (mesh.name !== part.id)
          mesh.userData[INSPECTION_IDENTITY_KEY] = part.id;
        parts.set(part.id, mesh);
        // Three's Mesh constructor ran updateMorphTargets(), so the dictionary
        // already names each target; applyPose writes the driven ones.
        const driven: Pick<IAutoMovieMeshMorphTarget, "name" | "driver">[] =
          listDrivenMorphTargets(
            drawnGeometry.type === "mesh"
              ? drawnGeometry.mesh.targets
              : undefined,
          );
        if (driven.length !== 0)
          mesh.userData.automovieMorphTargetDrivers = driven;
        if (part.transform !== null)
          applySceneObjectTransform(mesh, part.transform);

        if (isAutoMovieSkinnedMesh(mesh) && skin !== null) {
          const palette: string = `${dualQuaternion}:${JSON.stringify(skin.joints)}`;
          let skeleton: THREE.Skeleton | undefined = skeletons.get(palette);
          if (skeleton === undefined) {
            const jointBones: THREE.Bone<THREE.Object3DEventMap>[] =
              skin.joints.map(
                (
                  joint: AutoMovieSkinJoint,
                ): THREE.Bone<THREE.Object3DEventMap> => {
                  const bone: THREE.Bone<THREE.Object3DEventMap> | undefined =
                    bones.get(joint as AutoMovieHumanoidBone) ??
                    skeletonHelpers.get(joint as AutoMovieSkinHelperBone) ??
                    helperBones.get(joint)?.bone;
                  if (bone === undefined)
                    throw new Error(
                      `part "${part.id}" skin references missing bone "${joint}"`,
                    );
                  return bone;
                },
              );
            skeleton = own(buildSkinSkeleton(jointBones, dualQuaternion));
            skeletons.set(palette, skeleton);
          }
          group.add(mesh);

          // A palette's inverse binds are shared, but a mesh's authored TRS
          // determines its own bind matrix. Passing it explicitly also avoids
          // Three recalculating the shared inverses for each mesh.
          mesh.updateMatrixWorld(true);
          mesh.bind(skeleton, mesh.matrixWorld);
          const skinned: PosedSkinnedMesh[] = [
            mesh,
            ...pieces
              .slice(1)
              .map(
                (piece: IAutoMovieMesh): PosedSkinnedMesh =>
                  attachMorphRegionMesh(
                    mesh,
                    own(buildGeometry({ type: "mesh", mesh: piece })),
                    listDrivenMorphTargets(piece.targets),
                  ),
              ),
          ];
          if (
            part.geometry.type === "mesh" &&
            (part.geometry.mesh.contact !== undefined ||
              part.geometry.mesh.skin?.strain !== undefined) &&
            model.skeleton !== null
          )
            prepareRenderContact(
              part.geometry.mesh,
              model.skeleton,
              skinned.map(
                (piece: PosedSkinnedMesh): THREE.BufferGeometry =>
                  piece.geometry,
              ),
            )(skinned);
          for (const drawn of skinned) {
            drawn.normalizeSkinWeights();
            if (!dualQuaternion) continue;
            // The depth and distance passes would otherwise draw this skin
            // linearly blended. Three copies the beauty material's alpha, side
            // and clipping onto a custom shadow material before each draw, so
            // each mesh keeps its own pair rather than toggling a shared one.
            const depth: THREE.MeshDepthMaterial = own(
              new THREE.MeshDepthMaterial(),
            );
            const distance: THREE.MeshDistanceMaterial = own(
              new THREE.MeshDistanceMaterial(),
            );
            applyDualQuaternionSkinning(depth);
            applyDualQuaternionSkinning(distance);
            drawn.customDepthMaterial = depth;
            drawn.customDistanceMaterial = distance;
            // guide passes that swap the material read this to patch theirs
            drawn.userData.automovieDualQuaternionSkinning = true;
          }
        } else if (part.attachedBone !== null) {
          // An unknown attachedBone must throw like the skin path above (#1106):
          // the silent fallback parented a hand-held prop to the model root,
          // rendering it frozen at the origin while everything else looked right,
          // the silent-skip class #1051 removed from the viewer.
          const parentBone: THREE.Bone<THREE.Object3DEventMap> | undefined =
            bones.get(part.attachedBone);
          if (parentBone === undefined)
            throw new Error(
              `part "${part.id}" attachedBone references missing bone "${part.attachedBone}"`,
            );
          parentBone.add(mesh);
        } else {
          group.add(mesh);
        }
      }

      // Without a skeleton every part is fixed to the root: one rigid assembly
      // for placed collision checks while its parts keep their built placement.
      if (model.skeleton === null) bindCollisionAssembly(group, parts.values());

      return {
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
    },
  );
}
