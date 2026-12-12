import {
  AutoMovieEngineMath,
  AutoMovieEnginePopulationFormation,
  AutoMovieEngineProjection,
} from "@automovie/engine";
import {
  IAutoMovieCompiledFormationHero,
  IAutoMovieCompiledFormationLod,
  IAutoMovieDeliveryCrop,
  IAutoMovieFormationChunk,
  IAutoMovieFormationMotionState,
  IAutoMovieFormationSlotMotion,
  IAutoMovieFormationSlotState,
  IAutoMovieTransform,
  IAutoMovieVector3,
  type IAutoMovieConstraintError,
  type IAutoMovieFormationReform,
  type IAutoMovieResult,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderFormationCycle } from "../../scene/IAutoMovieRenderFormationCycle";
import type { IAutoMovieRenderFormationViewerObject } from "../../scene/IAutoMovieRenderFormationViewerObject";
import type { IAutoMovieRenderFormationViewerStats } from "../../scene/IAutoMovieRenderFormationViewerStats";
import { readSceneDeliveryCrop } from "../camera-inspection/readSceneDeliveryCrop";
import { bindCollisionInstances } from "../collision-inspection/bindCollisionInstances";
import type { IPrimaryFailure } from "../render-modes/IPrimaryFailure";
import type { IOwnedResource } from "../scene-assembly/IOwnedResource";
import { constructOwnedSceneResources } from "../scene-assembly/constructOwnedSceneResources";
import { objectTransform } from "../scene-assembly/objectTransform";
import { reportSceneRetirement } from "../scene-assembly/reportSceneRetirement";
import { toThreeVector } from "../scene-assembly/toThreeVector";
import type { IBuildInstancedFormationProps } from "./IBuildInstancedFormationProps";
import type { IChunkObject } from "./IChunkObject";
import type { IFormationChunkSlot } from "./IFormationChunkSlot";
import type { IFormationTierRepresentation } from "./IFormationTierRepresentation";
import type { ISlotException } from "./ISlotException";
import { bindFormationTierCycle } from "./bindFormationTierCycle";
import { boundsRadius } from "./boundsRadius";
import { createFormationRepresentations } from "./createFormationRepresentations";
import { describeFormationTextureSources } from "./describeFormationTextureSources";
import { disposeFormationRepresentations } from "./disposeFormationRepresentations";
import { prepareApplyFormationCycleCadence } from "./prepareApplyFormationCycleCadence";
import { prepareFormationSpacingOffset } from "./prepareFormationSpacingOffset";
import { prepareSlotMatrix } from "./prepareSlotMatrix";

/** Build one compact formation as chunked instance batches. */
export function buildInstancedFormation(
  input: IBuildInstancedFormationProps,
): IAutoMovieResult<IAutoMovieRenderFormationViewerObject, IAutoMovieConstraintError, null> {
  return constructOwnedSceneResources(
    (
      own: <Resource extends IOwnedResource>(
        resource: Resource,
      ) => Resource,
    ): IAutoMovieResult<IAutoMovieRenderFormationViewerObject, IAutoMovieConstraintError, null> => {
      const prepared: ReturnType<typeof createFormationRepresentations> = createFormationRepresentations(input);
      if (!prepared.success) return prepared;
      const representations: typeof prepared.value = prepared.value;
      own({
        dispose: (): void =>
          disposeFormationRepresentations(representations.values()),
      });
      const root: THREE.Group<THREE.Object3DEventMap> = new THREE.Group();
      root.name = `formation:${input.formation.id}`;
      root.position.copy(toThreeVector(input.formation.anchor));
      const restOffset = prepareFormationSpacingOffset(
        input.formation.anchor,
        0,
      )({ lateral: 1, depth: 1 });
      const prepareSpacingOffset = prepareFormationSpacingOffset(
        input.formation.anchor,
        input.formation.facingDeg,
      );
      const sampleMotion =
        AutoMovieEnginePopulationFormation.prepareSampleFormationMotion(
          input.motions ?? [],
          input.formation.id,
        );
      const slotPositions = sampleMotion.prepareSlots(input.formation);
      const formationFacingDeg: number = input.formation.facingDeg;
      const formationSeed: number = input.formation.seed;
      const defaultBaseMatrix: THREE.Matrix4 =
        prepareSlotMatrix(formationFacingDeg);
      const instanceMatrix: THREE.Matrix4 = new THREE.Matrix4();
      const slotPosition: THREE.Vector3 = new THREE.Vector3();
      const chunkBounds: THREE.Box3 = new THREE.Box3();
      const projection: THREE.Matrix4 = new THREE.Matrix4();
      const frustum: THREE.Frustum = new THREE.Frustum();
      const cameraPosition: THREE.Vector3 = new THREE.Vector3();
      const cameraRotation: THREE.Quaternion = new THREE.Quaternion();
      const heroWorldPosition: THREE.Vector3 = new THREE.Vector3();
      const chunkCenterWorld: THREE.Vector3 = new THREE.Vector3();
      const chunkCenterCamera: THREE.Vector3 = new THREE.Vector3();
      const chunkSphere: THREE.Sphere = new THREE.Sphere();
      const up: THREE.Vector3 = new THREE.Vector3(0, 1, 0);
      const exceptionRotation: THREE.Quaternion = new THREE.Quaternion();
      const presentScale: THREE.Vector3 = new THREE.Vector3(1, 1, 1);
      const absentScale: THREE.Vector3 = new THREE.Vector3(0, 0, 0);
      const heroes: Set<number> = new Set(
        input.formation.heroes.map(
          (hero: IAutoMovieCompiledFormationHero): number => hero.slot,
        ),
      );
      const cycles: IAutoMovieRenderFormationCycle[] = [
        ...representations.values(),
      ].flatMap(
        (
          representation: IFormationTierRepresentation,
        ): IAutoMovieRenderFormationCycle[] => {
          const cycle: IAutoMovieRenderFormationCycle | null =
            representation.cycle;
          return cycle === null ? [] : [cycle];
        },
      );
      const selectionRadius: number = input.formation.projectionRadius;
      const chunks: IChunkObject[] = input.formation.chunks.map(
        (chunk: IAutoMovieFormationChunk): IChunkObject => {
          const slots: IChunkObject["slots"] = [];
          const chunkEnd: number = chunk.start + chunk.count;
          for (let slot: number = chunk.start; slot < chunkEnd; ++slot)
            if (heroes.has(slot) === false) {
              const position: IAutoMovieVector3 = slotPositions.rest(slot);
              slots.push({
                slot,
                position,
                facingDeg: formationFacingDeg,
                motionPhase: AutoMovieEngineMath.seededValue(
                  formationSeed,
                  slot,
                  0x70686173,
                ),
                baseMatrix: defaultBaseMatrix,
                positionAt: slotPositions.prepareMember(slot, position),
              });
            }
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
          const slotCount: number = slots.length;
          if (slotCount > 0) {
            const slotIndices: number[] = new Array<number>(slotCount);
            const phases: Float32Array = new Float32Array(slotCount);
            for (let index: number = 0; index < slotCount; ++index) {
              const slot: IFormationChunkSlot = slots[index]!;
              slotIndices[index] = slot.slot;
              phases[index] = slot.motionPhase;
            }
            let firstMesh: THREE.InstancedMesh | undefined;
            for (let li: number = 0; li < input.formation.lod.length; ++li) {
              const lod: IAutoMovieCompiledFormationLod =
                input.formation.lod[li]!;
              const representation: IFormationTierRepresentation =
                representations.get(lod.tier)!;
              const geometry: THREE.BufferGeometry<
                THREE.NormalBufferAttributes,
                THREE.BufferGeometryEventMap
              > = own(representation.geometry.clone());
              geometry.setAttribute(
                "automoviePhase",
                new THREE.InstancedBufferAttribute(
                  li === 0 ? phases : new Float32Array(phases),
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
                  slotCount,
                ),
              );
              mesh.name = `${input.formation.id}:${chunk.index}:${lod.tier}`;
              // Placed collision checks read each drawn instance by its slot, and
              // leave member spacing inside the formation to its own owner.
              bindCollisionInstances(mesh, {
                id: root.name,
                group: { id: input.formation.id, kind: "managed-formation" },
                region: String(chunk.index),
                slots: li === 0 ? slotIndices : slotIndices.slice(),
              });
              bindFormationTierCycle(mesh, representation);
              if (firstMesh === undefined) {
                for (let index: number = 0; index < slotCount; ++index) {
                  const slot: IFormationChunkSlot = slots[index]!;
                  mesh.setMatrixAt(
                    index,
                    instanceMatrix
                      .copy(slot.baseMatrix)
                      .setPosition(restOffset(slot.position, slotPosition)),
                  );
                }
                firstMesh = mesh;
              } else {
                mesh.instanceMatrix.array.set(firstMesh.instanceMatrix.array);
              }
              mesh.instanceMatrix.needsUpdate = true;
              mesh.frustumCulled = false;
              mesh.visible = false;
              root.add(mesh);
              tiers.set(lod.tier, mesh);
            }
          }
          const restRadius: number = boundsRadius(chunk.bounds, chunk.centroid);
          return {
            runtime: chunk,
            center: toThreeVector(chunk.centroid).sub(root.position),
            restRadius,
            radius: restRadius,
            exceptionRadius: 0,
            slots,
            tiers,
            selected: null,
            removed: 0,
          };
        },
      );
      const drawableTiers: Set<"hero" | "near" | "far"> = new Set(
        chunks.flatMap((chunk: IChunkObject): ("hero" | "near" | "far")[] => [
          ...chunk.tiers.keys(),
        ]),
      );
      // The cues a unit was built with are the cues it performs, resolved once.
      // Which members are singled out is settled here and never revisited, so a
      // frame that re-read the caller's list would sample cues against a set of
      // exceptions that no longer answers to them: a member named after the build
      // has no instance to write, and one named before it would keep performing
      // whatever the new list happened to say. Reading it twice also left the second
      // `?? []` an arm no input could take, since a unit whose cues are absent has
      // no exception to sample for.
      const slotMotions: readonly IAutoMovieFormationSlotMotion[] =
        input.slotMotions ?? [];
      const sampleCadence =
        AutoMovieEnginePopulationFormation.prepareFormationCadenceSegments(
          input.motions ?? [],
          input.formation.id,
        );
      const applyCadence = cycles.map((cycle) =>
        prepareApplyFormationCycleCadence(
          cycle,
          sampleCadence,
        ),
      );
      const turnOffset =
        AutoMovieEnginePopulationFormation.prepareRotateFormationLocalOffset(
          input.formation.facingDeg,
        );
      // Every member a cue singles out, located once. Nothing is stored for the
      // members no cue names, which is what keeps a crowd of a hundred thousand
      // paying for the three exceptions it has and not for its own size.
      const members: Omit<ISlotException, "sample" | "placement">[] = [];
      for (const slot of new Set(
        slotMotions.flatMap((cue: IAutoMovieFormationSlotMotion): number[] =>
          cue.formation === input.formation.id ? cue.slots : [],
        ),
      )) {
        const chunk: IChunkObject | undefined = chunks.find(
          (candidate: IChunkObject): boolean =>
            slot >= candidate.runtime.start &&
            slot < candidate.runtime.start + candidate.runtime.count,
        );
        const index: number =
          chunk?.slots.findIndex(
            (member: IFormationChunkSlot): boolean => member.slot === slot,
          ) ?? -1;
        if (chunk === undefined || index < 0) continue;
        members.push({
          slot,
          chunk,
          index,
          designed: chunk.slots[index]!,
        });
      }
      const sampleSlot = AutoMovieEnginePopulationFormation.prepareSampleFormationSlotMotions(
        slotMotions,
        input.formation.id,
        members.map(({ slot }): number => slot),
      );
      const exceptions: ISlotException[] = members.map(
        (member): ISlotException => ({
          ...member,
          sample: sampleSlot(member.slot),
          placement: null,
        }),
      );
      let spacing: IAutoMovieFormationMotionState.ISpacingScale = {
        lateral: 1,
        depth: 1,
      };
      let offsetBySpacing = prepareSpacingOffset(spacing);
      // Track the base arrangement written into the instance matrices.
      let reform: IAutoMovieFormationReform | null = null;
      const singleLod: IAutoMovieCompiledFormationLod | null =
        input.formation.lod.length === 1 ? input.formation.lod[0]! : null;
      let rootMatrixReady: boolean = false;
      let lastRootX: number = NaN;
      let lastRootY: number = NaN;
      let lastRootZ: number = NaN;
      let lastRootFacing: number = NaN;
      const placedHeroes = input.formation.heroes.flatMap((hero) => {
        const object = input.heroObjects?.get(hero.actor);
        return object === undefined ? [] : [{
          actor: hero.actor,
          object,
          visual: input.heroVisualObjects?.get(hero.actor) ?? object,
          source: objectTransform(object),
          place: AutoMovieEnginePopulationFormation.prepareComposeFormationHeroTransform(
            hero.transform,
            input.formation.anchor,
            input.formation.facingDeg,
          ),
        }];
      });
      const stats: IAutoMovieRenderFormationViewerStats = {
        visible: { hero: 0, near: 0, far: 0 },
        culled: 0,
        removed: 0,
        heroes: input.formation.heroes.length,
      };
      let disposed: boolean = false;
      let disposalFailure: IPrimaryFailure | undefined;
      let retirements: (() => void)[] | undefined;
      const value: IAutoMovieRenderFormationViewerObject = {
        object: root,
        stats,
        describeTextureSources: (): ReturnType<
          typeof describeFormationTextureSources
        > =>
          describeFormationTextureSources(
            input.formation.id,
            representations,
            drawableTiers,
          ),
        dispose(): void {
          if (disposed) {
            if (disposalFailure !== undefined) throw disposalFailure.error;
            return;
          }
          disposed = true;
          const ownedTiers: IFormationTierRepresentation[] = [
            ...representations.values(),
          ];
          retirements = [
            (): void => {
              root.removeFromParent();
            },
            ...chunks.flatMap((chunk: IChunkObject): (() => void)[] =>
              [...chunk.tiers.values()].flatMap(
                (mesh: THREE.InstancedMesh): (() => void)[] => [
                  (): void => mesh.geometry.dispose(),
                  (): void => mesh.dispose(),
                ],
              ),
            ),
            (): void => disposeFormationRepresentations(ownedTiers),
            (): void => {
              root.clear();
            },
          ];
          try {
            reportSceneRetirement(retirements);
            for (const chunk of chunks) {
              chunk.tiers.clear();
              chunk.slots.length = 0;
            }
            representations.clear();
            drawableTiers.clear();
            cycles.length = 0;
            chunks.length = 0;
            exceptions.length = 0;
            placedHeroes.length = 0;
            retirements = undefined;
          } catch (error) {
            disposalFailure = { error };
            throw error;
          }
        },
        update(
          camera: THREE.PerspectiveCamera,
          viewportHeight: number,
          time: number | undefined,
          heroSources: ReadonlyMap<string, IAutoMovieTransform> | undefined,
        ): void {
          if (disposed)
            throw new Error(`Formation "${input.formation.id}" is disposed.`);
          stats.visible.hero = 0;
          stats.visible.near = 0;
          stats.visible.far = 0;
          stats.culled = 0;
          stats.removed = 0;
          const t: number = time ?? 0;
          const { motion: sampled, arrangement } = sampleMotion.sample(t);
          for (const apply of applyCadence) apply(t);
          const rootX: number = input.formation.anchor.x + sampled.translation.x;
          const rootY: number = input.formation.anchor.y + sampled.translation.y;
          const rootZ: number = input.formation.anchor.z + sampled.translation.z;
          const rootFacing: number = sampled.facingOffsetDeg;
          const rootMoved: boolean =
            !rootMatrixReady ||
            root.parent !== null ||
            rootX !== lastRootX ||
            rootY !== lastRootY ||
            rootZ !== lastRootZ ||
            rootFacing !== lastRootFacing;
          if (rootMoved) {
            root.position.set(rootX, rootY, rootZ);
            root.quaternion.setFromAxisAngle(
              up,
              THREE.MathUtils.degToRad(rootFacing),
            );
            lastRootX = rootX;
            lastRootY = rootY;
            lastRootZ = rootZ;
            lastRootFacing = rootFacing;
          }
          // Spacing opens and closes an arrangement; a re-form changes which
          // arrangement it is. Both move a member relative to its neighbours, so
          // neither can ride on the group transform above and both rewrite the
          // same instance matrices -- together, so a frame that changes both pays
          // for one pass and cannot apply one against the other's stale reading.
          const arrangementChanged: boolean =
            sampled.spacingScale.lateral !== spacing.lateral ||
            sampled.spacingScale.depth !== spacing.depth ||
            sampled.reform?.layout !== reform?.layout ||
            sampled.reform?.fromLayout !== reform?.fromLayout ||
            sampled.reform?.progress !== reform?.progress;
          if (arrangementChanged) {
            spacing = { ...sampled.spacingScale };
            reform = sampled.reform;
            offsetBySpacing = prepareSpacingOffset(spacing);
          }
          if (arrangementChanged) {
            for (const chunk of chunks) {
              chunkBounds.makeEmpty();
              // Every tier of a chunk holds the same matrices: each is built
              // from the same slots and every write below reaches all tiers.
              // So each slot is composed and written once, into the first
              // tier, and the other tiers copy its finished array, as three's
              // `InstancedMesh.copy` copies `instanceMatrix`.
              const [first, ...others]: THREE.InstancedMesh[] = [
                ...chunk.tiers.values(),
              ];
              chunk.slots.forEach((slot, index): void => {
                const position: THREE.Vector3 = offsetBySpacing(
                  slot.positionAt(arrangement),
                  slotPosition,
                );
                instanceMatrix.copy(slot.baseMatrix).setPosition(position);
                if (reform !== null) chunkBounds.expandByPoint(position);
                first?.setMatrixAt(index, instanceMatrix);
              });
              if (first !== undefined)
                for (const mesh of others)
                  mesh.instanceMatrix.array.set(first.instanceMatrix.array);
              if (reform === null) {
                offsetBySpacing(chunk.runtime.centroid, chunk.center);
                chunk.radius =
                  chunk.restRadius *
                  Math.max(1, spacing.lateral, spacing.depth);
              } else if (chunkBounds.isEmpty() === false) {
                chunkBounds.getCenter(chunk.center);
                chunk.radius = chunkBounds.max.distanceTo(chunk.center);
              }
              // three uploads only the listed ranges when any are listed, so a
              // whole rewrite replaces pending sparse ranges with one whole range
              // that later sparse ranges merge into before the next upload.
              for (const mesh of chunk.tiers.values()) {
                mesh.instanceMatrix.clearUpdateRanges();
                mesh.instanceMatrix.addUpdateRange(
                  0,
                  mesh.instanceMatrix.array.length,
                );
                mesh.instanceMatrix.needsUpdate = true;
              }
            }
          }
          // The members singled out, written after the unit-wide pass so a spacing
          // rewrite cannot undo them. Only the exceptions are touched, so this costs
          // what the author authored rather than what the crowd holds.
          //
          // The offset is authored in the unit's own frame and is turned by the
          // unit's designed heading alone, because the scene graph above already
          // carries the cue's own turn and its travel. That is the same composition
          // the engine's placement performs in one step for a gate that has no
          // scene graph to carry half of it.
          for (const { chunk } of exceptions) {
            chunk.removed = 0;
            chunk.exceptionRadius = 0;
          }
          for (const exception of exceptions) {
            const state: IAutoMovieFormationSlotState =
              exception.sample(t);
            let placement: ISlotException["placement"] = exception.placement;
            // A base rewrite replaces the stored sparse matrix and can shift
            // the center used to measure its culling radius.
            if (
              arrangementChanged ||
              placement === null ||
              placement.present !== state.present ||
              !Object.is(placement.x, state.offset.x) ||
              !Object.is(placement.y, state.offset.y) ||
              !Object.is(placement.z, state.offset.z) ||
              !Object.is(placement.facingOffsetDeg, state.facingOffsetDeg)
            ) {
              const offset: IAutoMovieVector3 = turnOffset(state.offset);
              const position: THREE.Vector3 = offsetBySpacing(
                exception.designed.positionAt(arrangement),
                slotPosition,
              );
              position.x += offset.x;
              position.y += offset.y;
              position.z += offset.z;
              // A member out of the shot is written at zero scale rather than dropped
              // from the buffer. Restacking an instance buffer would renumber every
              // member after it and cost the crowd's own size every time one member
              // left; a degenerate matrix rasterizes nothing and costs one write.
              instanceMatrix.compose(
                position,
                exceptionRotation.setFromAxisAngle(
                  up,
                  THREE.MathUtils.degToRad(
                    exception.designed.facingDeg + state.facingOffsetDeg,
                  ),
                ),
                state.present ? presentScale : absentScale,
              );
              for (const mesh of exception.chunk.tiers.values()) {
                mesh.setMatrixAt(exception.index, instanceMatrix);
                mesh.instanceMatrix.addUpdateRange(exception.index * 16, 16);
                mesh.instanceMatrix.needsUpdate = true;
              }
              placement = {
                x: state.offset.x,
                y: state.offset.y,
                z: state.offset.z,
                facingOffsetDeg: state.facingOffsetDeg,
                present: state.present,
                radius: state.present
                  ? position.distanceTo(exception.chunk.center)
                  : 0,
              };
              exception.placement = placement;
            }
            if (state.present === false) {
              ++exception.chunk.removed;
              ++stats.removed;
            } else
              exception.chunk.exceptionRadius = Math.max(
                exception.chunk.exceptionRadius,
                placement.radius,
              );
          }
          if (rootMoved) {
            root.updateMatrixWorld(true);
            rootMatrixReady = true;
          }
          camera.updateMatrixWorld(true);
          camera.updateProjectionMatrix();
          projection.multiplyMatrices(
            camera.projectionMatrix,
            camera.matrixWorldInverse,
          );
          frustum.setFromProjectionMatrix(projection);
          const needCameraDetail: boolean =
            placedHeroes.length > 0 || singleLod === null;
          let halfY: number = 0;
          let deliveryCrop: IAutoMovieDeliveryCrop | undefined;
          let effectiveHalfY: number = 0;
          if (needCameraDetail) {
            camera.getWorldPosition(cameraPosition);
            camera.getWorldQuaternion(cameraRotation);
            halfY = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
            deliveryCrop = readSceneDeliveryCrop(camera);
            effectiveHalfY =
              halfY *
              (deliveryCrop === undefined
                ? 1
                : deliveryCrop.bottom - deliveryCrop.top);
          }
          const heroVisible =
            placedHeroes.length === 0
              ? undefined
              : AutoMovieEngineProjection.preparePerspectiveFrustumSphere({
                  camera: {
                    position: cameraPosition,
                    rotation: cameraRotation,
                  },
                  near: camera.near,
                  far: camera.far,
                  halfY,
                  aspect: camera.aspect,
                  crop: deliveryCrop,
                });
          for (const { actor, object, visual, source, place } of placedHeroes) {
            const transformed: IAutoMovieTransform = place(
              heroSources?.get(actor) ?? source,
              sampled,
            );
            object.position.copy(toThreeVector(transformed.translation));
            object.quaternion.set(
              transformed.rotation.x,
              transformed.rotation.y,
              transformed.rotation.z,
              transformed.rotation.w,
            );
            object.scale.set(
              transformed.scale.x,
              transformed.scale.y,
              transformed.scale.z,
            );
            object.updateMatrixWorld(true);
            visual.getWorldPosition(heroWorldPosition);
            const worldRadius: number =
              selectionRadius *
              Math.max(
                Math.abs(transformed.scale.x),
                Math.abs(transformed.scale.y),
                Math.abs(transformed.scale.z),
              );
            object.visible = heroVisible!(heroWorldPosition, worldRadius);
            if (object.visible) ++stats.visible.hero;
          }
          for (const chunk of chunks) {
            chunkCenterWorld.copy(chunk.center);
            root.localToWorld(chunkCenterWorld);
            chunkSphere.set(
              chunkCenterWorld,
              Math.max(chunk.radius, chunk.exceptionRadius) + selectionRadius,
            );
            if (frustum.intersectsSphere(chunkSphere) === false) {
              for (const mesh of chunk.tiers.values()) mesh.visible = false;
              stats.culled += chunk.runtime.anonymousCount - chunk.removed;
              continue;
            }
            let selected: IAutoMovieCompiledFormationLod;
            if (singleLod !== null) {
              selected = singleLod;
            } else {
              const distance: number = Math.max(
                0.001,
                cameraPosition.distanceTo(chunkCenterWorld),
              );
              const cameraDepth: number = Math.max(
                0.001,
                -chunkCenterCamera
                  .copy(chunkCenterWorld)
                  .applyMatrix4(camera.matrixWorldInverse).z,
              );
              const projectedPixels: number =
                (selectionRadius * viewportHeight) /
                (effectiveHalfY * cameraDepth);
              selected = AutoMovieEnginePopulationFormation.selectFormationLod({
                lod: input.formation.lod,
                distance,
                projectedPixels,
                previous: chunk.selected,
              }).lod;
            }
            chunk.selected = selected.tier;
            for (const [tier, mesh] of chunk.tiers)
              mesh.visible = tier === selected.tier;
            stats.visible[selected.tier] +=
              chunk.runtime.anonymousCount - chunk.removed;
          }
        },
      };
      return { success: true, value };
    },
  );
}
