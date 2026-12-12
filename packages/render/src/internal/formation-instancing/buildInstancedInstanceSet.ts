import {
  AutoMovieEngineMath,
  AutoMovieEnginePopulationFormation,
  AutoMovieEnginePopulationRuntime,
} from "@automovie/engine";
import type {
  IAutoMovieColor,
  IAutoMovieCompiledFormationLod,
  IAutoMovieCompiledInstancePrototype,
  IAutoMovieConstraintError,
  IAutoMovieDeliveryCrop,
  IAutoMovieInstanceChunk,
  IAutoMovieInstanceSlot,
  IAutoMovieResult,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderBuildInstancedInstanceSetProps } from "../../scene/IAutoMovieRenderBuildInstancedInstanceSetProps";
import type { IAutoMovieRenderInstanceSetViewerObject } from "../../scene/IAutoMovieRenderInstanceSetViewerObject";
import type { IAutoMovieRenderInstanceSetViewerStats } from "../../scene/IAutoMovieRenderInstanceSetViewerStats";
import { readSceneDeliveryCrop } from "../camera-inspection/readSceneDeliveryCrop";
import type { IPrimaryFailure } from "../render-modes/IPrimaryFailure";
import type { IOwnedResource } from "../scene-assembly/IOwnedResource";
import { constructOwnedSceneResources } from "../scene-assembly/constructOwnedSceneResources";
import { reportSceneRetirement } from "../scene-assembly/reportSceneRetirement";
import { toThreeVector } from "../scene-assembly/toThreeVector";
import type { IInstanceChunkObject } from "./IInstanceChunkObject";
import type { IInstancePrototypeChunkObject } from "./IInstancePrototypeChunkObject";
import type { IInstanceRepresentation } from "./IInstanceRepresentation";
import { INSTANCE_SET_PREFIX } from "./INSTANCE_SET_PREFIX";
import { boundsRadius } from "./boundsRadius";
import { instanceMatrix } from "./instanceMatrix";
import { maximumInstanceScale } from "./maximumInstanceScale";
import { prepareInstanceSetPrototypeRepresentation } from "./prepareInstanceSetPrototypeRepresentation";

/**
 * Build one non-formation crowd, vegetation, prop, facade or ornament set.
 *
 * Matrices, colours, scales and numeric trait attributes are regenerated from
 * compact runtime data. No slot becomes a scene node: the set holds one batch
 * per chunk, prototype and LOD tier, and each member costs one instance
 * matrix.
 *
 * A prototype is a portable model the builder flattens or a host-loaded object
 * from `prototypeObjects`, such as a registered static glTF, flattened by the
 * same rigid path. A skinned, morphed or multi-material source mesh is refused
 * by name. Generated prototype materials are owned and reused as white
 * instance-only variants; loaded prototype materials are borrowed and cloned
 * before whitening.
 *
 * @param input The compact set, its portable prototype models and any
 *   host-loaded prototype objects.
 * @returns The set's group, its LOD and culling accounting, the per-camera
 *   visibility update and its release.
 */
export function buildInstancedInstanceSet(
  input: IAutoMovieRenderBuildInstancedInstanceSetProps,
): IAutoMovieResult<IAutoMovieRenderInstanceSetViewerObject, IAutoMovieConstraintError, IAutoMovieRenderInstanceSetViewerObject | null> {
  return constructOwnedSceneResources(
    (
      own: <Resource extends IOwnedResource>(
        resource: Resource,
      ) => Resource,
    ): IAutoMovieResult<IAutoMovieRenderInstanceSetViewerObject, IAutoMovieConstraintError, IAutoMovieRenderInstanceSetViewerObject | null> => {
      const root: THREE.Group<THREE.Object3DEventMap> = new THREE.Group();
      // One decoded carrier per authored swatch. `setColorAt` copies its
      // components, and a block may hold a hundred thousand slots, so neither the
      // transfer function nor its temporary label belongs in the per-slot cost.
      const paletteColors: Map<string, THREE.Color> = new Map<
        string,
        THREE.Color
      >();
      root.name = `${INSTANCE_SET_PREFIX}${input.instanceSet.id}`;
      root.position.copy(toThreeVector(input.instanceSet.anchor));
      const prototypes: IAutoMovieCompiledInstancePrototype[] = [];
      const representations: Map<string, Map<IAutoMovieCompiledFormationLod["tier"], IInstanceRepresentation>> = new Map();
      const errors: IAutoMovieConstraintError[] = [];
      for (const [index, prototype] of input.instanceSet.prototypes.entries()) {
        const built: ReturnType<typeof prepareInstanceSetPrototypeRepresentation> =
          prepareInstanceSetPrototypeRepresentation(input, prototype, index);
        if (!built.success) {
          errors.push(...built.errors);
          continue;
        }
        for (const representation of built.value.values()) {
          own(representation.geometry);
          for (const material of representation.materials) own(material);
        }
        prototypes.push(prototype);
        representations.set(prototype.id, built.value);
      }
      if (errors.length !== 0 && prototypes.length === 0)
        return { success: false, value: null, errors };
      // The largest axis scale any slot of this set can reach, measured once. It is
      // read for every chunk of every frame, and an explicit block may hold a
      // hundred thousand transforms, so measuring it per frame would both cost the
      // set's own size each frame and blow the argument limit of a spread.
      const maximumScale: number = maximumInstanceScale(input.instanceSet);
      const traitNames: string[] = input.instanceSet.variation.traits.map(
        (trait: { name: string; min: number; max: number }): string =>
          trait.name,
      );
      const slotOf: (slot: number) => IAutoMovieInstanceSlot =
        AutoMovieEnginePopulationRuntime.prepareInstanceSlot(input.instanceSet);
      const chunks: IInstanceChunkObject[] = input.instanceSet.chunks.map(
        (chunk: IAutoMovieInstanceChunk): IInstanceChunkObject => {
          const slots: IAutoMovieInstanceSlot[] = Array.from(
            { length: chunk.count },
            (_: unknown, index: number): IAutoMovieInstanceSlot =>
              slotOf(chunk.start + index),
          );
          const visibleSlots: IAutoMovieInstanceSlot[] = slots.filter(
            (slot: IAutoMovieInstanceSlot): boolean => slot.visible,
          );
          const prototypeObjects: IInstancePrototypeChunkObject[] =
            prototypes.flatMap(
              (
                prototype: IAutoMovieCompiledInstancePrototype,
              ): IInstancePrototypeChunkObject[] => {
                const selectedSlots: IAutoMovieInstanceSlot[] =
                  visibleSlots.filter(
                    (slot: IAutoMovieInstanceSlot): boolean =>
                      slot.prototype === prototype.id,
                  );
                if (selectedSlots.length === 0) return [];
                const tiers: Map<
                  "hero" | "near" | "far",
                  THREE.InstancedMesh<
                    THREE.BufferGeometry<
                      THREE.NormalBufferAttributes,
                      THREE.BufferGeometryEventMap
                    >,
                    | THREE.Material<THREE.MaterialEventMap>
                    | THREE.Material<THREE.MaterialEventMap>[],
                    THREE.Object3DEventMap
                  >
                > = new Map<
                  IAutoMovieCompiledFormationLod["tier"],
                  THREE.InstancedMesh
                >();
                const tierRepresentations: Map<
                  "hero" | "near" | "far",
                  IInstanceRepresentation
                > = representations.get(prototype.id)!;
                for (const lod of prototype.lod) {
                  const representation: IInstanceRepresentation =
                    tierRepresentations.get(lod.tier)!;
                  const geometry: THREE.BufferGeometry<
                    THREE.NormalBufferAttributes,
                    THREE.BufferGeometryEventMap
                  > = own(representation.geometry.clone());
                  for (const [traitIndex, traitName] of traitNames.entries())
                    geometry.setAttribute(
                      `automovieTrait${traitIndex}`,
                      new THREE.InstancedBufferAttribute(
                        // Every declared trait is regenerated for every slot, so a
                        // declared name always names a value on the slot it came from.
                        new Float32Array(
                          selectedSlots.map(
                            (slot: IAutoMovieInstanceSlot): number =>
                              slot.traits[traitName]!,
                          ),
                        ),
                        1,
                      ),
                    );
                  const mesh: THREE.InstancedMesh<
                    THREE.BufferGeometry<
                      THREE.NormalBufferAttributes,
                      THREE.BufferGeometryEventMap
                    >,
                    THREE.Material<THREE.MaterialEventMap>[],
                    THREE.Object3DEventMap
                  > = own(
                    new THREE.InstancedMesh(
                      geometry,
                      representation.materials,
                      selectedSlots.length,
                    ),
                  );
                  mesh.name = `${input.instanceSet.id}:${chunk.index}:${prototype.id}:${lod.tier}`;
                  mesh.userData.automovieTraitNames = [...traitNames];
                  mesh.userData.automoviePrototype = prototype.id;
                  mesh.userData.automovieSlots = selectedSlots.map(
                    (slot: IAutoMovieInstanceSlot): number => slot.slot,
                  );
                  selectedSlots.forEach(
                    (slot: IAutoMovieInstanceSlot, index: number): void => {
                      mesh.setMatrixAt(
                        index,
                        instanceMatrix(slot, input.instanceSet.anchor),
                      );
                      // A palette entry is an sRGB swatch, so it is decoded here by the
                      // engine's own transfer function rather than by handing the string
                      // to `THREE.Color`. Both decodes agree to every bit this attribute
                      // can hold, but three's runs only while the global
                      // `ColorManagement.enabled` is true, and a host that switches it
                      // off would silently brighten every instanced set while materials
                      // built from an `IAutoMovieColor` triple stayed where they were.
                      // Decoding explicitly is also what makes the two authoring paths
                      // one conversion: the builder decodes a model palette with this
                      // same function on its way into `baseColor`.
                      let paint: THREE.Color | undefined = paletteColors.get(
                        slot.palette,
                      );
                      if (paint === undefined) {
                        const linear: IAutoMovieColor =
                          AutoMovieEngineMath.srgbHexToLinearColor(
                            slot.palette,
                          );
                        paint = new THREE.Color(linear.r, linear.g, linear.b);
                        paletteColors.set(slot.palette, paint);
                      }
                      mesh.setColorAt(index, paint);
                    },
                  );
                  mesh.instanceMatrix.needsUpdate = true;
                  // A batch is only built for a prototype that owns at least one slot,
                  // so `setColorAt` above has already allocated the color attribute.
                  mesh.instanceColor!.needsUpdate = true;
                  mesh.computeBoundingBox();
                  mesh.computeBoundingSphere();
                  mesh.frustumCulled = false;
                  mesh.visible = false;
                  root.add(mesh);
                  tiers.set(lod.tier, mesh);
                }
                return [
                  {
                    projectionRadius: prototype.projectionRadius,
                    count: selectedSlots.length,
                    lod: prototype.lod,
                    tiers,
                    selected: null,
                  },
                ];
              },
            );
          return {
            runtime: chunk,
            radius: boundsRadius(chunk.bounds, chunk.centroid),
            prototypes: prototypeObjects,
          };
        },
      );
      const drawn: number = chunks.reduce(
        (count: number, chunk: IInstanceChunkObject): number =>
          count +
          chunk.prototypes.reduce(
            (
              prototypeCount: number,
              prototype: IInstancePrototypeChunkObject,
            ): number => prototypeCount + prototype.count,
            0,
          ),
        0,
      );
      const stats: IAutoMovieRenderInstanceSetViewerStats = {
        visible: { hero: 0, near: 0, far: 0 },
        culled: 0,
        hidden: input.instanceSet.count - drawn,
      };
      let disposed: boolean = false;
      let disposalFailure: IPrimaryFailure | undefined;
      let retirements: (() => void)[] | undefined;
      const value: IAutoMovieRenderInstanceSetViewerObject = {
        object: root,
        stats,
        dispose(): void {
          if (disposed) {
            if (disposalFailure !== undefined) throw disposalFailure.error;
            return;
          }
          disposed = true;
          const geometries: Set<THREE.BufferGeometry> =
            new Set<THREE.BufferGeometry>();
          const materials: Set<THREE.Material> = new Set<THREE.Material>();
          const meshes: Set<THREE.InstancedMesh> =
            new Set<THREE.InstancedMesh>();
          for (const chunk of chunks)
            for (const prototype of chunk.prototypes)
              for (const mesh of prototype.tiers.values()) {
                geometries.add(mesh.geometry);
                meshes.add(mesh);
              }
          for (const tiers of representations.values())
            for (const representation of tiers.values()) {
              geometries.add(representation.geometry);
              for (const material of representation.materials)
                materials.add(material);
            }
          retirements = [
            (): void => {
              root.removeFromParent();
            },
            ...[...geometries].map(
              (geometry: THREE.BufferGeometry): (() => void) =>
                (): void =>
                  geometry.dispose(),
            ),
            ...[...meshes].map(
              (mesh: THREE.InstancedMesh): (() => void) =>
                (): void =>
                  mesh.dispose(),
            ),
            ...[...materials].map(
              (material: THREE.Material): (() => void) =>
                (): void =>
                  material.dispose(),
            ),
            (): void => {
              root.clear();
            },
          ];
          try {
            reportSceneRetirement(retirements);
            chunks.length = 0;
            representations.clear();
            paletteColors.clear();
            retirements = undefined;
          } catch (error) {
            disposalFailure = { error };
            throw error;
          }
        },
        update(camera: THREE.PerspectiveCamera, viewportHeight: number): void {
          if (disposed)
            throw new Error(
              `Instance set "${input.instanceSet.id}" is disposed.`,
            );
          stats.visible = { hero: 0, near: 0, far: 0 };
          stats.culled = 0;
          root.updateMatrixWorld(true);
          camera.updateMatrixWorld(true);
          camera.updateProjectionMatrix();
          const projection: THREE.Matrix4 =
            new THREE.Matrix4().multiplyMatrices(
              camera.projectionMatrix,
              camera.matrixWorldInverse,
            );
          const frustum: THREE.Frustum =
            new THREE.Frustum().setFromProjectionMatrix(projection);
          const cameraPosition: THREE.Vector3 = new THREE.Vector3();
          camera.getWorldPosition(cameraPosition);
          const halfY: number = Math.tan(
            THREE.MathUtils.degToRad(camera.fov) / 2,
          );
          const deliveryCrop: IAutoMovieDeliveryCrop | undefined =
            readSceneDeliveryCrop(camera);
          const effectiveHalfY: number =
            halfY *
            (deliveryCrop === undefined
              ? 1
              : deliveryCrop.bottom - deliveryCrop.top);
          for (const chunk of chunks) {
            const center: THREE.Vector3 = root.localToWorld(
              new THREE.Vector3(
                chunk.runtime.centroid.x - input.instanceSet.anchor.x,
                chunk.runtime.centroid.y - input.instanceSet.anchor.y,
                chunk.runtime.centroid.z - input.instanceSet.anchor.z,
              ),
            );
            // Chunk bounds describe slot origins. Expand their sphere by the
            // supplied projection-radius estimate times the largest slot scale.
            // Containment requires that estimate to cover the prototype's offsets
            // and depth; a fallback estimate cannot independently guarantee that
            // a rotated or scaled near-frustum instance remains visible.
            const sphere: THREE.Sphere = new THREE.Sphere(
              center,
              chunk.radius + input.instanceSet.projectionRadius * maximumScale,
            );
            if (frustum.intersectsSphere(sphere) === false) {
              for (const prototype of chunk.prototypes)
                for (const mesh of prototype.tiers.values())
                  mesh.visible = false;
              stats.culled += chunk.prototypes.reduce(
                (
                  count: number,
                  prototype: IInstancePrototypeChunkObject,
                ): number => count + prototype.count,
                0,
              );
              continue;
            }
            const distance: number = Math.max(
              0.001,
              cameraPosition.distanceTo(center),
            );
            const cameraDepth: number = Math.max(
              0.001,
              -center.clone().applyMatrix4(camera.matrixWorldInverse).z,
            );
            for (const prototype of chunk.prototypes) {
              const projectedPixels: number =
                (prototype.projectionRadius * maximumScale * viewportHeight) /
                (effectiveHalfY * cameraDepth);
              const selected: IAutoMovieCompiledFormationLod =
                AutoMovieEnginePopulationFormation.selectFormationLod({
                  lod: prototype.lod,
                  distance,
                  projectedPixels,
                  previous: prototype.selected,
                }).lod;
              prototype.selected = selected.tier;
              for (const [tier, mesh] of prototype.tiers)
                mesh.visible = tier === selected.tier;
              stats.visible[selected.tier] += prototype.count;
            }
          }
        },
      };
      return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
    },
  );
}
