import { mergeGeometries } from "#three-addon/utils/BufferGeometryUtils";
import type { IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";
import * as THREE from "three";

import { reportSceneRetirement } from "../scene-assembly/reportSceneRetirement";
import { isMaterial } from "../three-kinds/isMaterial";
import { isSkinnedMesh } from "../three-kinds/isSkinnedMesh";
import type { IInstancedGeometry } from "./IInstancedGeometry";

/**
 * Clone rigid parts into world-rest geometry in their shared traversal order.
 *
 * Skin, morph and multi-material sources are refused before merging. Mixed
 * colour and relief presence is normalized on the owned clones, which keep the
 * original material objects; no source buffer or material changes.
 * Intermediate clones retire after the merge or any refusal, and a cleanup
 * refusal also retires the untransferred merged geometry and keeps every
 * cause. Each array made here goes to a `BufferAttribute`, which owns it
 * without the copy `Float32BufferAttribute` makes, so the merge copies it
 * once.
 *
 * @param parts The rigid meshes, in traversal order.
 * @param owner The owner named in refusals.
 * @returns The merged geometry and the part materials.
 */
export function flattenRigidParts(
  parts: readonly THREE.Mesh[],
  owner: string,
  path: string = "$input.parts",
): IAutoMovieResult<IInstancedGeometry, IAutoMovieConstraintError, null> {
  const errors: IAutoMovieConstraintError[] = [];
  function refusal(path: string, value: unknown, reason: string, fix: string): void {
    errors.push({
      domain: "constraint", kind: "type", severity: "error", path, value,
      expected: "A compatible rigid mesh representation", reason, fix,
    });
  }
  for (const [index, mesh] of parts.entries()) {
    const part: string = `${path}[${index}]`;
    if (isSkinnedMesh(mesh))
      refusal(`${part}.skin`, mesh.name, `${owner} has a skinned source mesh.`,
        "Choose a fixed-pose rigid model for this instanced tier.");
    if (Object.values(mesh.geometry.morphAttributes).some((attributes): boolean => attributes.length > 0))
      refusal(`${part}.geometry.morphAttributes`, mesh.name, `${owner} has morph-target source geometry.`,
        "Bake the mesh shape before using it as a rigid instance.");
    if (!isMaterial(mesh.material))
      refusal(`${part}.material`, mesh.material.length, `${owner} has a multi-material source mesh.`,
        "Split the mesh into rigid parts with one material each.");
    const position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined = mesh.geometry.getAttribute("position");
    const color: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined = mesh.geometry.getAttribute("color");
    if (position === undefined)
      refusal(`${part}.geometry.position`, mesh.name,
        `${owner} has a source mesh with no vertex positions.`,
        "Supply a rigid source mesh with its vertex positions.");
    if (color !== undefined && ((color.itemSize !== 3 && color.itemSize !== 4) ||
      (position !== undefined && color.count !== position.count)))
      refusal(`${part}.geometry.color`, { components: color.itemSize, vertices: color.count },
        `${owner} needs one RGB or RGBA colour per vertex.`,
        "Supply RGB or RGBA colours for every vertex in the source geometry.");
  }
  if (parts.length === 0)
    refusal(path, parts.length, `${owner} cannot be flattened for instancing.`,
      "Supply at least one rigid source mesh.");
  if (errors.length !== 0) return { success: false, value: null, errors };
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  let merged: THREE.BufferGeometry | undefined;
  try {
    parts.forEach(
      (
        mesh: THREE.Mesh<
          THREE.BufferGeometry<
            THREE.NormalBufferAttributes,
            THREE.BufferGeometryEventMap
          >,
          | THREE.Material<THREE.MaterialEventMap>
          | THREE.Material<THREE.MaterialEventMap>[],
          THREE.Object3DEventMap
        >,
        index: number,
      ): void => {
        const flattened: THREE.BufferGeometry<
          THREE.NormalBufferAttributes,
          THREE.BufferGeometryEventMap
        > = mesh.geometry.clone();
        geometries.push(flattened);
        flattened.applyMatrix4(mesh.matrixWorld);
        flattened.setAttribute(
          "automoviePart",
          new THREE.BufferAttribute(
            new Float32Array(flattened.getAttribute("position")!.count).fill(
              index,
            ),
            1,
          ),
        );
        materials.push(mesh.material as THREE.Material);
      },
    );
    // Mixed colour presence has a defined identity, unlike a missing UV layout.
    // Normalize imported integer/interleaved RGB(A) to one Float32 layout and
    // fill bare vertices (and RGB alpha) with one. Only owned clones are changed.
    let colorSize: number = 0;
    for (const geometry of geometries) {
      const color:
        | THREE.BufferAttribute<THREE.BufferAttributeEventMap>
        | THREE.InterleavedBufferAttribute = geometry.getAttribute("color");
      if (color === undefined) continue;
      colorSize = Math.max(colorSize, color.itemSize);
    }
    if (colorSize !== 0)
      for (const geometry of geometries) {
        const color:
          | THREE.BufferAttribute<THREE.BufferAttributeEventMap>
          | THREE.InterleavedBufferAttribute = geometry.getAttribute("color");
        const count: number = geometry.getAttribute("position").count;
        const values: Float32Array<ArrayBuffer> = new Float32Array(
          count * colorSize,
        ).fill(1);
        if (color !== undefined)
          for (let vertex: number = 0; vertex < count; ++vertex)
            for (let channel: number = 0; channel < color.itemSize; ++channel)
              values[vertex * colorSize + channel] = color.getComponent(
                vertex,
                channel,
              );
        geometry.setAttribute(
          "color",
          new THREE.BufferAttribute(values, colorSize),
        );
      }
    // relief weights likewise: a bare vertex's is one, its material not reading it
    if (
      geometries.some(
        (
          geometry: THREE.BufferGeometry<
            THREE.NormalBufferAttributes,
            THREE.BufferGeometryEventMap
          >,
        ): boolean => geometry.hasAttribute("reliefWeight"),
      )
    )
      for (const geometry of geometries)
        if (!geometry.hasAttribute("reliefWeight"))
          geometry.setAttribute(
            "reliefWeight",
            new THREE.BufferAttribute(
              new Float32Array(geometry.getAttribute("position").count).fill(1),
              1,
            ),
          );
    const geometry: THREE.BufferGeometry<
      THREE.NormalBufferAttributes,
      THREE.BufferGeometryEventMap
    > = mergeGeometries(geometries, true);
    if (geometry !== null) merged = geometry;
    if (geometry === null)
      refusal(path, parts.length, `${owner} cannot be flattened for instancing.`,
        "Use source geometry with matching vertex attribute layouts.");
  } catch (error) {
    reportSceneRetirement(
      [
        ...geometries.map(
          (geometry: THREE.BufferGeometry): (() => void) =>
            (): void =>
              geometry.dispose(),
        ),
        ...(merged === undefined ? [] : [(): void => merged!.dispose()]),
      ],
      { error },
    );
    throw error;
  }
  try {
    reportSceneRetirement(
      geometries.map(
        (geometry: THREE.BufferGeometry): (() => void) =>
          (): void =>
            geometry.dispose(),
      ),
    );
  } catch (error) {
    reportSceneRetirement(merged === undefined ? [] : [(): void => merged!.dispose()], {
      error,
    });
    throw error;
  }
  return merged === undefined
    ? { success: false, value: null, errors }
    : { success: true, value: { geometry: merged, materials } };
}
