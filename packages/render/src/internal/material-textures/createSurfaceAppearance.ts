import type { IAutoMovieVector3 } from "@automovie/interface";
import * as THREE from "three";

import type { AutoMovieRenderSurfaceAppearance } from "../../scene/AutoMovieRenderSurfaceAppearance";
import type { ISurfaceVertexAdapter } from "../scene-assembly/ISurfaceVertexAdapter";
import { createSurfaceVertexAdapter } from "../scene-assembly/createSurfaceVertexAdapter";
import { readBufferAttribute } from "../scene-assembly/readBufferAttribute";
import { PosedSkinnedMesh } from "../skeletal-pose/PosedSkinnedMesh";
import { isAutoMovieSkinnedMesh } from "../three-kinds/isAutoMovieSkinnedMesh";
import { isMaterial } from "../three-kinds/isMaterial";
import { isSkinnedMesh } from "../three-kinds/isSkinnedMesh";
import type { ISurfaceAppearanceRecord } from "./ISurfaceAppearanceRecord";
import { exceedsF32 } from "./exceedsF32";

/**
 * Apply provider-local color and compression to actual vertices, with owned
 * resources.
 */
export function createSurfaceAppearance(
  input: AutoMovieRenderSurfaceAppearance.ICreateSurfaceAppearanceProps,
): AutoMovieRenderSurfaceAppearance.ISurfaceAppearanceResult {
  const meshes: Set<THREE.Mesh> = new Set();
  for (const surface of input.surfaces) {
    if (meshes.has(surface.mesh))
      throw new Error("Surface appearance requires unique mesh ownership");
    meshes.add(surface.mesh);
  }
  const records: ISurfaceAppearanceRecord[] = [];
  let disposed: boolean = false;
  function dispose(): void {
    if (disposed) return;
    disposed = true;
    for (const record of records) {
      if (record.mesh.geometry === record.geometry)
        record.mesh.geometry = record.originalGeometry;
      if (
        record.mesh.material === record.materials ||
        record.mesh.material === record.materials[0]
      )
        record.mesh.material = record.originalMaterial;
      record.geometry.dispose();
      for (const material of record.materials) material.dispose();
    }
  }
  try {
    for (const surface of input.surfaces) {
      const originalGeometry: THREE.BufferGeometry = surface.mesh.geometry;
      const originalMaterial: THREE.Material | THREE.Material[] =
        surface.mesh.material;
      const source: THREE.Material[] = [originalMaterial].flat();
      const position:
        | THREE.BufferAttribute
        | THREE.InterleavedBufferAttribute
        | undefined = originalGeometry.getAttribute("position");
      if (!position)
        throw new Error("Surface appearance requires actual vertex positions");
      const previousColor:
        | THREE.BufferAttribute
        | THREE.InterleavedBufferAttribute
        | undefined = originalGeometry.getAttribute("color");
      const positions: Float32Array = copySurfaceVertices(
        position,
        position.count,
      );
      const colors: Float32Array = previousColor
        ? copySurfaceVertices(previousColor, position.count)
        : new Float32Array(positions.length).fill(1);
      const geometry: THREE.BufferGeometry = originalGeometry.clone();
      const materials: THREE.Material[] = source.map(
        (material: (typeof source)[number]): THREE.Material => {
          const copy: THREE.Material & { vertexColors?: boolean } =
            material.clone();
          // Three's clone omits compile hooks and JSON-copies userData. Preserve
          // the existing skin/detail patch operations and their texture ownership.
          copy.onBeforeCompile = material.onBeforeCompile;
          copy.customProgramCacheKey = material.customProgramCacheKey;
          if (material.userData.shaderPatches !== undefined)
            copy.userData.shaderPatches = [...material.userData.shaderPatches];
          copy.vertexColors = true;
          copy.needsUpdate = true;
          return copy;
        },
      );
      geometry.setAttribute(
        "position",
        new THREE.BufferAttribute(positions.slice(), 3),
      );
      geometry.setAttribute(
        "color",
        new THREE.BufferAttribute(colors.slice(), 3),
      );
      records.push({
        ...surface,
        originalGeometry,
        originalMaterial,
        geometry,
        materials,
        positions,
        colors,
        moved: false,
        adapter: null,
      });
      surface.mesh.geometry = geometry;
      surface.mesh.material = isMaterial(
        originalMaterial,
      )
        ? materials[0]!
        : materials;
    }
  } catch (error: unknown) {
    dispose();
    throw error;
  }
  return {
    update: (seconds: number): void => {
      if (disposed || seconds < 0)
        throw new Error("Invalid surface-appearance update");
      for (const record of records) {
        const position: THREE.BufferAttribute = readBufferAttribute(
          record.geometry,
          "position",
        );
        const color: THREE.BufferAttribute = readBufferAttribute(
          record.geometry,
          "color",
        );
        const restored: boolean = record.moved;
        if (restored) {
          position.copyArray(record.positions);
          position.needsUpdate = true;
          if (isAutoMovieSkinnedMesh(record.mesh)) record.mesh.invalidatePose();
        }
        const adapter: ISurfaceVertexAdapter | null =
          input.space === "posed-mesh"
            ? (record.adapter ??= createSurfaceVertexAdapter(record.mesh))
            : null;
        let moved: boolean = false;
        let posedDisplacement:
          | ReturnType<ISurfaceVertexAdapter["prepareDisplacement"]>
          | undefined;
        for (let index: number = 0; index < position.count; index++) {
          const offset: number = index * 3;
          const sourceX: number = record.positions[offset]!;
          const sourceY: number = record.positions[offset + 1]!;
          const sourceZ: number = record.positions[offset + 2]!;
          const point: IAutoMovieVector3 = adapter
            ? adapter.point(index)
            : { x: sourceX, y: sourceY, z: sourceZ };
          const sample: ReturnType<typeof input.sample> = input.sample(
            record.bone,
            point,
            seconds,
            record.mesh,
          );

          const displacement: IAutoMovieVector3 = sample.displacement;
          const displaces: boolean =
            displacement.x !== 0 || displacement.y !== 0 || displacement.z !== 0;
          let x: number = sourceX;
          let y: number = sourceY;
          let z: number = sourceZ;
          if (displaces) {
            const delta: IAutoMovieVector3 = adapter
              ? (posedDisplacement ??= adapter.prepareDisplacement())(
                  index,
                  displacement,
                )
              : displacement;
            x += delta.x;
            y += delta.y;
            z += delta.z;
          }
          const red: number = record.colors[offset]! * sample.color[0];
          const green: number = record.colors[offset + 1]! * sample.color[1];
          const blue: number = record.colors[offset + 2]! * sample.color[2];
          if (
            (displaces && (exceedsF32(x) || exceedsF32(y) || exceedsF32(z))) ||
            exceedsF32(red) ||
            exceedsF32(green) ||
            exceedsF32(blue)
          )
            throw new Error(
              `The surface vertex result for ${record.bone} exceeds GPU f32 range`,
            );
          if (displaces) {
            x = Math.fround(x);
            y = Math.fround(y);
            z = Math.fround(z);
            if (x !== sourceX || y !== sourceY || z !== sourceZ) {
              position.setXYZ(index, x, y, z);
              record.moved = true;
              moved = true;
            }
          }
          color.setXYZ(index, red, green, blue);
        }
        if (moved) position.needsUpdate = true;
        color.needsUpdate = true;
        if (moved || restored) {
          record.geometry.computeVertexNormals();
          record.geometry.computeBoundingSphere();
          record.geometry.computeBoundingBox();
          if (isAutoMovieSkinnedMesh(record.mesh)) record.mesh.invalidatePose();
          else if (isSkinnedMesh(record.mesh))
            PosedSkinnedMesh.clearBounds(record.mesh);
        }
        record.moved = moved;
      }
    },
    dispose,
  };
}

/** Copy the source vertices to GPU precision after checking their range. */
function copySurfaceVertices(
  attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  count: number,
): Float32Array {
  const values: Float32Array = new Float32Array(count * 3);
  for (let index: number = 0; index < count; index++) {
    const x: number = attribute.getX(index);
    const y: number = attribute.getY(index);
    const z: number = attribute.getZ(index);
    if (exceedsF32(x) || exceedsF32(y) || exceedsF32(z))
      throw new Error("Surface source exceeds GPU f32 range");
    const offset: number = index * 3;
    values[offset] = x;
    values[offset + 1] = y;
    values[offset + 2] = z;
  }
  return values;
}
