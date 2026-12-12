import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanBindBone,
} from "@automovie/interface";
import * as THREE from "three";

import { buildHumanPolygon } from "../polygon-body/buildHumanPolygon";
import { HUMANOID_JOINT_SOURCES } from "../render-modes/HUMANOID_JOINT_SOURCES";
import type { IPoseFigure } from "../render-modes/IPoseFigure";
import type { IPrimaryFailure } from "../render-modes/IPrimaryFailure";
import { readPoseHandedness } from "../render-modes/readPoseHandedness";
import type { IOwnedResource } from "../scene-assembly/IOwnedResource";
import { constructOwnedSceneResources } from "../scene-assembly/constructOwnedSceneResources";
import { reportSceneRetirement } from "../scene-assembly/reportSceneRetirement";
import type { IEvaluatedInstancedTrackPose } from "./IEvaluatedInstancedTrackPose";
import type { IFlattenedPolygonCohortEntry } from "./IFlattenedPolygonCohortEntry";
import type { IInstancedPolygonActorInput } from "./IInstancedPolygonActorInput";
import type { IInstancedPolygonTrack } from "./IInstancedPolygonTrack";
import type { IInstancedPolygonTracksObject } from "./IInstancedPolygonTracksObject";
import type { IInstancedPolygonTracksOptions } from "./IInstancedPolygonTracksOptions";
import type { IInstancedPolygonTracksStats } from "./IInstancedPolygonTracksStats";
import type { IInstancedTrackPagePlan } from "./IInstancedTrackPagePlan";
import type { IInstancedTrackPagingPlan } from "./IInstancedTrackPagingPlan";
import type { IInstancedTrackUniforms } from "./IInstancedTrackUniforms";
import type { PolygonTrackDetailLevel } from "./PolygonTrackDetailLevel";
import { applyInstancedTrackMaterial } from "./applyInstancedTrackMaterial";
import { evaluateInstancedTrackFrame } from "./evaluateInstancedTrackFrame";
import { evaluateInstancedTrackPose } from "./evaluateInstancedTrackPose";
import { filterPolygonTrackBones } from "./filterPolygonTrackBones";
import { flattenPolygonParts } from "./flattenPolygonParts";
import { packInstancedTrackPage } from "./packInstancedTrackPage";
import { planInstancedTrackPages } from "./planInstancedTrackPages";

/**
 * Build one GPU-sampled instanced rigid-part batch for individually performed
 * polygon actors (#4776).
 *
 * Actors sharing one `geometryKey` and detail level reuse a single flattened
 * bind-local geometry inside one `THREE.InstancedMesh` (1 draw call). Cohorts
 * spanning distinct body dimensions or detail levels batch into one
 * `THREE.BatchedMesh` (1 draw call, following
 * `three.js/src/objects/BatchedMesh.js:_initMatricesTexture`). Prepared display
 * rows are uploaded once into RGBA32F `DataTexture` pages (following
 * `three.js/src/objects/Skeleton.js:computeBoneTexture`), so `update(seconds)`
 * performs 0 CPU part matrix writes per actor-frame.
 */
export function buildInstancedPolygonActors(
  actors: readonly IInstancedPolygonActorInput[],
  options: IInstancedPolygonTracksOptions = {},
): IInstancedPolygonTracksObject {
  if (actors.length === 0)
    throw new Error("buildInstancedPolygonActors requires at least one actor.");

  return constructOwnedSceneResources(
    (
      own: <Resource extends IOwnedResource>(resource: Resource) => Resource,
    ): IInstancedPolygonTracksObject => {
      const tracks: readonly IInstancedPolygonTrack[] = actors.map(
        (actor: IInstancedPolygonActorInput): IInstancedPolygonTrack =>
          actor.track,
      );
      const paging: IInstancedTrackPagingPlan = planInstancedTrackPages(
        tracks,
        options.maxTextureSize,
        options.maxPageBytes,
      );
      const pageTextures: THREE.DataTexture[] = paging.pages.map(
        (page: IInstancedTrackPagePlan): THREE.DataTexture =>
          own(packInstancedTrackPage(tracks, page)),
      );

      // Build one flattened bind-local geometry per distinct (geometryKey, detailLevel).
      const flattenedByKey: Map<string, IFlattenedPolygonCohortEntry> =
        new Map();
      const actorGeomKeys: string[] = [];
      for (const actor of actors) {
        const level: PolygonTrackDetailLevel = actor.detailLevel ?? "full";
        const key: string = `${actor.geometryKey}\0${level}`;
        actorGeomKeys.push(key);
        if (flattenedByKey.has(key)) continue;
        const filteredOrder: readonly string[] = filterPolygonTrackBones(
          actor.track.order,
          level,
        ).bones;
        const drawing: ReturnType<typeof buildHumanPolygon> = buildHumanPolygon(
          actor.opening,
        );
        try {
          const chestBone: IAutoMovieHumanBindBone | undefined =
            actor.opening.bones.find(
              (b: IAutoMovieHumanBindBone): boolean => b.bone === "chest",
            );
          const chestDepth: number =
            chestBone === undefined ? 0 : 2 * chestBone.radius;
          const flattened: ReturnType<typeof flattenPolygonParts> =
            flattenPolygonParts(
              drawing.parts,
              filteredOrder,
              `instanced-polygon:${actor.id}`,
            );
          const ownedGeometry: THREE.BufferGeometry = own(flattened.geometry);
          const ownedMaterial: THREE.Material = own(flattened.material.clone());
          flattenedByKey.set(key, {
            geometry: ownedGeometry,
            material: ownedMaterial,
            chestDepth,
            order: filteredOrder,
          });
        } finally {
          drawing.dispose();
        }
      }

      const singleGeometry: boolean = flattenedByKey.size === 1;
      const mode: "instanced" | "batched" = singleGeometry
        ? "instanced"
        : "batched";
      const firstPage: IInstancedTrackPagePlan = paging.pages[0]!;

      // Build per-actor track metadata buffers for the initial page.
      const metaArray: Float32Array<ArrayBuffer> = new Float32Array(
        actors.length * 4,
      );
      const timingArray: Float32Array<ArrayBuffer> = new Float32Array(
        actors.length * 4,
      );
      const chestArray: Float32Array<ArrayBuffer> = new Float32Array(
        actors.length * 2,
      );
      function writePageMetadata(page: IInstancedTrackPagePlan): void {
        for (let i: number = 0; i < actors.length; ++i) {
          const actor: IInstancedPolygonActorInput = actors[i]!;
          const geom: IFlattenedPolygonCohortEntry = flattenedByKey.get(
            actorGeomKeys[i]!,
          )!;
          metaArray[i * 4] = page.actorBaseTexels[i]!;
          metaArray[i * 4 + 1] = actor.track.order.length + 1;
          metaArray[i * 4 + 2] = actor.track.offsets.length;
          metaArray[i * 4 + 3] = actor.track.frames;
          timingArray[i * 4] = actor.track.start;
          timingArray[i * 4 + 1] = actor.track.rate;
          timingArray[i * 4 + 2] =
            actor.track.duration === undefined ? -1 : actor.track.duration;
          timingArray[i * 4 + 3] = 0;
          chestArray[i * 2] = geom.order.indexOf("chest");
          chestArray[i * 2 + 1] = geom.chestDepth;
        }
      }
      writePageMetadata(firstPage);

      let batchMetaData: Float32Array<ArrayBuffer> | undefined;
      let batchMetaTexture: THREE.DataTexture | undefined;
      if (!singleGeometry) {
        // 3 RGBA32F texels per actor: meta, timing, chestInfo.
        const totalTexels: number = actors.length * 3;
        const metaWidth: number = Math.min(4096, Math.max(4, totalTexels));
        const metaHeight: number = Math.ceil(totalTexels / metaWidth);
        batchMetaData = new Float32Array(metaWidth * metaHeight * 4);
        batchMetaTexture = own(
          new THREE.DataTexture(
            batchMetaData,
            metaWidth,
            metaHeight,
            THREE.RGBAFormat,
            THREE.FloatType,
          ),
        );
        batchMetaTexture.minFilter = THREE.NearestFilter;
        batchMetaTexture.magFilter = THREE.NearestFilter;
        batchMetaTexture.wrapS = THREE.ClampToEdgeWrapping;
        batchMetaTexture.wrapT = THREE.ClampToEdgeWrapping;
        batchMetaTexture.generateMipmaps = false;
        batchMetaTexture.colorSpace = THREE.NoColorSpace;
      }

      function syncBatchMetaTexture(): void {
        if (batchMetaData === undefined || batchMetaTexture === undefined)
          return;
        for (let i: number = 0; i < actors.length; ++i) {
          const dst: number = i * 12;
          batchMetaData[dst] = metaArray[i * 4]!;
          batchMetaData[dst + 1] = metaArray[i * 4 + 1]!;
          batchMetaData[dst + 2] = metaArray[i * 4 + 2]!;
          batchMetaData[dst + 3] = metaArray[i * 4 + 3]!;
          batchMetaData[dst + 4] = timingArray[i * 4]!;
          batchMetaData[dst + 5] = timingArray[i * 4 + 1]!;
          batchMetaData[dst + 6] = timingArray[i * 4 + 2]!;
          batchMetaData[dst + 7] = timingArray[i * 4 + 3]!;
          batchMetaData[dst + 8] = chestArray[i * 2]!;
          batchMetaData[dst + 9] = chestArray[i * 2 + 1]!;
          batchMetaData[dst + 10] = 0;
          batchMetaData[dst + 11] = 0;
        }
        batchMetaTexture.needsUpdate = true;
      }
      syncBatchMetaTexture();

      const uniforms: IInstancedTrackUniforms = {
        automovieTrackTexture: { value: pageTextures[0]! },
        automovieTrackTime: { value: actors[0]!.track.start },
        automovieTrackPageStart: { value: firstPage.startFrame },
        automovieTrackPageEnd: { value: firstPage.endFrame },
        automovieTrackSample: { value: 0 },
        ...(batchMetaTexture === undefined
          ? {}
          : { automovieBatchTrackMeta: { value: batchMetaTexture } }),
      };

      const identity: THREE.Matrix4 = new THREE.Matrix4();
      const root: THREE.Group = new THREE.Group();
      root.name = "human.polygon.instanced";
      let mesh: THREE.InstancedMesh | THREE.BatchedMesh;
      let metaAttribute: THREE.InstancedBufferAttribute | undefined;

      if (singleGeometry) {
        const only: IFlattenedPolygonCohortEntry = [
          ...flattenedByKey.values(),
        ][0]!;
        applyInstancedTrackMaterial(only.material, uniforms);
        metaAttribute = new THREE.InstancedBufferAttribute(metaArray, 4);
        only.geometry.setAttribute("automovieTrackMeta", metaAttribute);
        only.geometry.setAttribute(
          "automovieTrackTiming",
          new THREE.InstancedBufferAttribute(timingArray, 4),
        );
        only.geometry.setAttribute(
          "automovieTrackChest",
          new THREE.InstancedBufferAttribute(chestArray, 2),
        );
        const instanced: THREE.InstancedMesh = own(
          new THREE.InstancedMesh(only.geometry, only.material, actors.length),
        );
        for (let i: number = 0; i < actors.length; ++i)
          instanced.setMatrixAt(i, identity);
        instanced.instanceMatrix.needsUpdate = true;
        instanced.frustumCulled = false;
        mesh = instanced;
      } else {
        const distinct: [string, IFlattenedPolygonCohortEntry][] = [
          ...flattenedByKey.entries(),
        ];
        const sharedMaterial: THREE.Material = own(
          distinct[0]![1].material.clone(),
        );
        applyInstancedTrackMaterial(sharedMaterial, uniforms);
        let maxVertexCount: number = 0;
        let maxIndexCount: number = 0;
        for (const [, entry] of distinct) {
          maxVertexCount += entry.geometry.getAttribute("position")!.count;
          maxIndexCount +=
            entry.geometry.index === null
              ? entry.geometry.getAttribute("position")!.count
              : entry.geometry.index.count;
        }
        const batched: THREE.BatchedMesh = own(
          new THREE.BatchedMesh(
            actors.length,
            maxVertexCount,
            maxIndexCount,
            sharedMaterial,
          ),
        );
        const geometryIds: Map<string, number> = new Map();
        for (const [key, entry] of distinct)
          geometryIds.set(key, batched.addGeometry(entry.geometry));
        for (let i: number = 0; i < actors.length; ++i) {
          const instanceId: number = batched.addInstance(
            geometryIds.get(actorGeomKeys[i]!)!,
          );
          batched.setMatrixAt(instanceId, identity);
        }
        batched.frustumCulled = false;
        mesh = batched;
      }
      root.add(mesh);

      const stats: IInstancedPolygonTracksStats = {
        mode,
        actors: actors.length,
        drawCalls: 1,
        pageCount: paging.pages.length,
        activePage: 0,
        bytesPerActorSecond: paging.bytesPerActorSecond,
        totalTextureBytes: paging.totalBytes,
        cpuPartWrites: 0,
        pageSwaps: 0,
      };
      const primaryTrack: IInstancedPolygonTrack = actors[0]!.track;
      let disposed: boolean = false;
      let disposalFailure: IPrimaryFailure | undefined;

      // The pose pass reads each actor's joints at the second and sample the
      // shader draws, by the CPU mirror of its sampling: part frames carry the
      // joints in actor space, the root row places the actor under the mesh.
      // Part and root rows only turn and move, so every actor's handedness is
      // the mesh's world placement's.
      HUMANOID_JOINT_SOURCES.set(
        root,
        (needed: ReadonlySet<string>): IPoseFigure[] => {
          if (disposed) return [];
          const seconds: number = uniforms.automovieTrackTime.value;
          const sample: number = uniforms.automovieTrackSample.value;
          const turn: THREE.Quaternion = new THREE.Quaternion();
          const offset: THREE.Vector3 = new THREE.Vector3();
          const handedness: 1 | -1 = readPoseHandedness(mesh.matrixWorld);
          return actors.map(
            (actor: IInstancedPolygonActorInput): IPoseFigure => {
              const pose: IEvaluatedInstancedTrackPose =
                evaluateInstancedTrackPose(actor.track, seconds, sample);
              turn.fromArray(pose.root.rotation);
              offset.fromArray(pose.root.position);
              const joints: Map<AutoMovieHumanoidBone, THREE.Vector3> =
                new Map();
              for (const part of pose.parts)
                if (needed.has(part.bone))
                  joints.set(
                    part.bone as AutoMovieHumanoidBone,
                    new THREE.Vector3()
                      .fromArray(part.position)
                      .applyQuaternion(turn)
                      .add(offset)
                      .applyMatrix4(mesh.matrixWorld),
                  );
              return { bones: joints, handedness };
            },
          );
        },
      );

      function selectPage(seconds: number): number {
        if (paging.pages.length === 1) return 0;
        const { lower }: ReturnType<typeof evaluateInstancedTrackFrame> =
          evaluateInstancedTrackFrame(primaryTrack, seconds);
        for (let i: number = 0; i < paging.pages.length; ++i) {
          const page: IInstancedTrackPagePlan = paging.pages[i]!;
          if (
            lower >= page.startFrame &&
            (lower < page.endFrame || i === paging.pages.length - 1)
          )
            return i;
        }
        return paging.pages.length - 1;
      }

      return {
        object: root,
        mesh,
        uniforms,
        paging,
        stats,
        update(seconds: number, sampleIndex: number = 0): void {
          if (disposed)
            throw new Error("Instanced polygon tracks object is disposed.");
          uniforms.automovieTrackTime.value = seconds;
          uniforms.automovieTrackSample.value = sampleIndex;
          const nextPage: number = selectPage(seconds);
          if (nextPage !== stats.activePage) {
            const page: IInstancedTrackPagePlan = paging.pages[nextPage]!;
            uniforms.automovieTrackTexture.value = pageTextures[nextPage]!;
            uniforms.automovieTrackPageStart.value = page.startFrame;
            uniforms.automovieTrackPageEnd.value = page.endFrame;
            writePageMetadata(page);
            if (metaAttribute !== undefined) metaAttribute.needsUpdate = true;
            syncBatchMetaTexture();
            stats.activePage = nextPage;
            ++stats.pageSwaps;
          }
        },
        dispose(): void {
          if (disposed) {
            if (disposalFailure !== undefined) throw disposalFailure.error;
            return;
          }
          disposed = true;
          try {
            reportSceneRetirement([
              (): void => {
                root.removeFromParent();
              },
              (): void => {
                root.clear();
              },
              (): void => mesh.dispose(),
              ...pageTextures.map(
                (texture: THREE.DataTexture): (() => void) =>
                  (): void =>
                    texture.dispose(),
              ),
              ...(batchMetaTexture === undefined
                ? []
                : [(): void => batchMetaTexture!.dispose()]),
              ...[...flattenedByKey.values()].flatMap(
                (entry): (() => void)[] => [
                  (): void => entry.geometry.dispose(),
                  (): void => entry.material.dispose(),
                ],
              ),
            ]);
          } catch (error) {
            disposalFailure = { error };
            throw error;
          }
        },
      };
    },
  );
}
