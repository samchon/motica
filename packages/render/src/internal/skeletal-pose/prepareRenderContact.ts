import {
  AutoMovieEngineImplicitSkinning,
  AutoMovieEngineKinematics,
  AutoMovieEngineSkinning,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieJointAxes,
  IAutoMovieMesh,
  IAutoMovieMeshMorphTarget,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieSkeleton,
} from "@automovie/interface";
import * as THREE from "three";

import { CONTACT_BINDING } from "./CONTACT_BINDING";
import type { IContactBinding } from "./IContactBinding";
import type { IContactMesh } from "./IContactMesh";
import type { IPreparedRenderContact } from "./IPreparedRenderContact";
import type { PosedSkinnedMesh } from "./PosedSkinnedMesh";
import { createContactGeometry } from "./createContactGeometry";

/**
 * Bind one field projector to the original mesh and index each occurrence
 * of its vertices across the pieces, including duplicates at shared seams.
 */
export function prepareRenderContact(
  source: IAutoMovieMesh,
  skeleton: IAutoMovieSkeleton,
  geometries: readonly THREE.BufferGeometry[],
): IPreparedRenderContact {
  const rest: readonly IAutoMovieResolvedBone[] =
    AutoMovieEngineKinematics.prepareResolvePose(skeleton)({
      skeleton: skeleton.id,
      root: null,
      joints: [],
    });
  const factory: AutoMovieEngineImplicitSkinning.IMeshContact =
    AutoMovieEngineImplicitSkinning.prepareMeshContact(
      source,
      rest,
      skeleton.helpers,
    );
  const targets: readonly IAutoMovieMeshMorphTarget[] = source.targets ?? [];
  const starts: number[] = [];
  let count: number = 0;
  for (const geometry of geometries) {
    starts.push(count);
    count += geometry.getAttribute("position").count;
  }
  const first: Int32Array = new Int32Array(source.positions.length / 3).fill(
    -1,
  );
  const next: Int32Array = new Int32Array(count);
  const piece: Int32Array = new Int32Array(count);
  geometries.forEach((geometry: THREE.BufferGeometry, part: number): void => {
    const indices: Int32Array | undefined =
      geometry.userData.automovieSourceVertices;
    const size: number = geometry.getAttribute("position").count;
    for (let i: number = 0; i < size; ++i) {
      const v: number = indices?.[i] ?? i;
      const at: number = starts[part]! + i;
      next[at] = first[v]!;
      first[v] = at;
      piece[at] = part;
    }
  });
  return bind;

  function bind(
    meshes: readonly PosedSkinnedMesh[],
    owned?: THREE.BufferGeometry[],
  ): void {
    const read: ReturnType<
      typeof AutoMovieEngineSkinning.prepareMorphTargetWeights
    > = AutoMovieEngineSkinning.prepareMorphTargetWeights(targets);
    const slots: [number[], number[], number[]][] = [];
    for (const mesh of meshes) {
      (mesh as IContactMesh)[CONTACT_BINDING] = null;
      if (mesh.morphTargetInfluences === undefined) continue;
      const local: number[] = [];
      const full: number[] = [];
      targets.forEach((target: IAutoMovieMeshMorphTarget, i: number): void => {
        const index: number | undefined =
          mesh.morphTargetDictionary?.[target.name];
        if (
          index === undefined ||
          target.driver === null ||
          target.driver === undefined
        )
          return;
        local.push(index);
        full.push(i);
      });
      if (local.length !== 0)
        slots.push([mesh.morphTargetInfluences, local, full]);
    }
    let previous: Int32Array = new Int32Array(0);
    let shaded: Int32Array | undefined;
    const normals: Float64Array | undefined =
      source.skin?.strain !== undefined && source.normals !== null
        ? new Float64Array(source.positions.length)
        : undefined;
    const dirty: Set<THREE.BufferAttribute> = new Set();
    (meshes[0]! as IContactMesh)[CONTACT_BINDING] = instantiate;

    function instantiate(
      axes: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
    ): ReturnType<IContactBinding> {
      const project: AutoMovieEngineImplicitSkinning.IProjectMeshContact =
        factory.instantiate(axes);
      return (
        pose: IAutoMoviePose,
        resolved: readonly IAutoMovieResolvedBone[],
        onContact?: Parameters<ReturnType<IContactBinding>>[2],
      ): void => {
        const driven: (number | undefined)[] = read(pose);
        for (const [influences, local, full] of slots)
          for (let i: number = 0; i < local.length; ++i)
            influences[local[i]!] = driven[full[i]!] ?? 0;
        const start: number = onContact === undefined ? 0 : performance.now();
        const {
          regions,
          vertices,
          positions,
          normalVertices,
        }: AutoMovieEngineImplicitSkinning.IDisplacement = project(
          resolved,
          driven,
          pose.helpers,
          normals,
        );
        if (previous.length !== 0 || vertices.length !== 0) {
          write(previous, "position", source.positions);
          if (shaded) write(shaded, "normal", source.normals!);
          write(vertices, "position", source.positions, positions);
          if (normalVertices) write(normalVertices, "normal", normals!);
          shaded = normalVertices;
          previous = vertices;
          for (const buffer of dirty) buffer.needsUpdate = true;
          dirty.clear();
        }
        onContact?.(performance.now() - start, regions, vertices.length);
      };
    }

    function write(
      vertices: Int32Array,
      name: "position" | "normal",
      values: ArrayLike<number>,
      delta?: Float64Array,
    ): void {
      for (let i: number = 0; i < vertices.length; ++i) {
        const v: number = vertices[i]!;
        for (let at: number = first[v]!; at !== -1; at = next[at]!) {
          const region: number = piece[at]!;
          const mesh: PosedSkinnedMesh = meshes[region]!;
          if (owned !== undefined && mesh.geometry === geometries[region]) {
            mesh.geometry = createContactGeometry(mesh.geometry, normals !== undefined);
            owned.push(mesh.geometry);
          }
          const attribute: THREE.BufferAttribute =
            mesh.geometry.getAttribute(name) as THREE.BufferAttribute;
          const local: number = at - starts[region]!;
          attribute.setXYZ(
            local,
            values[3 * v]! + (delta?.[3 * i] ?? 0),
            values[3 * v + 1]! + (delta?.[3 * i + 1] ?? 0),
            values[3 * v + 2]! + (delta?.[3 * i + 2] ?? 0),
          );
          mark(attribute, local);
        }
      }
    }

    function mark(attribute: THREE.BufferAttribute, local: number): void {
      dirty.add(attribute);
      // Keep changes pending across poses when the piece has been culled.
      const range:
        | THREE.BufferAttribute["updateRanges"][number]
        | undefined = attribute.updateRanges[0];
      if (range === undefined) attribute.addUpdateRange(3 * local, 3);
      else {
        const end: number = Math.max(
          range.start + range.count,
          3 * local + 3,
        );
        range.start = Math.min(range.start, 3 * local);
        range.count = end - range.start;
      }
    }
  }
}
