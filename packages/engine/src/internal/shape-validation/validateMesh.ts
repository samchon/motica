import type {
  IAutoMovieMesh,
  IAutoMovieViolationAppendRangeSink,
} from "@automovie/interface";

import { appendMeshTopology } from "./appendMeshTopology";
import { validateBufferLength } from "./validateBufferLength";
import { validateMeshSkin } from "./validateMeshSkin";
import { validateMeshTargets } from "./validateMeshTargets";
import { validateSkinInfluences } from "./validateSkinInfluences";
import { validateTupleBuffer } from "./validateTupleBuffer";

/**
 * Admit tuple/cardinality buffers, dense numeric elements, vertex references,
 * skin bindings, a part skin's packing (its joints are the owning model's to
 * judge), morph targets and their drivers, and shared welded topology.
 */
export function validateMesh(
  mesh: IAutoMovieMesh,
  path: string,
  boneNames: ReadonlySet<string>,
  collector: IAutoMovieViolationAppendRangeSink,
): void {
  validateTupleBuffer(mesh.positions, 3, `${path}.positions`, collector);
  // An empty buffer is a multiple of 3, so validateTupleBuffer accepts it; a
  // mesh with no vertices is degenerate geometry (empty GLB export, empty
  // collision proxy) and belongs in the correction round, not at render time,
  // the mesh mirror of a primitive's strictly-positive extents.
  if (mesh.positions.length === 0)
    collector.push(
      "type",
      `${path}.positions`,
      "a mesh must contain at least one vertex",
      mesh.positions.length,
    );
  const vertexCount: number = mesh.positions.length / 3;

  if (mesh.normals !== null) {
    validateTupleBuffer(mesh.normals, 3, `${path}.normals`, collector);
    validateBufferLength(
      mesh.normals,
      vertexCount * 3,
      `${path}.normals`,
      "normals must contain one xyz triple per position vertex",
      collector,
    );
  }

  if (mesh.uvs !== null) {
    validateTupleBuffer(mesh.uvs, 2, `${path}.uvs`, collector);
    validateBufferLength(
      mesh.uvs,
      vertexCount * 2,
      `${path}.uvs`,
      "uvs must contain one uv pair per position vertex",
      collector,
    );
  }

  if (mesh.colors !== undefined) {
    validateTupleBuffer(mesh.colors, 3, `${path}.colors`, collector);
    validateBufferLength(
      mesh.colors,
      vertexCount * 3,
      `${path}.colors`,
      "colors must contain one linear RGB triple per position vertex",
      collector,
    );
    mesh.colors.forEach((value: number, index: number): void => {
      if (value < 0 || value > 1)
        collector.push(
          "range",
          `${path}.colors[${index}]`,
          "vertex colour components must be in [0, 1]",
          value,
        );
    });
  }

  if (mesh.reliefWeights !== undefined) {
    validateBufferLength(
      mesh.reliefWeights,
      vertexCount,
      `${path}.reliefWeights`,
      "reliefWeights must contain one factor per position vertex",
      collector,
    );
    for (let index: number = 0; index < mesh.reliefWeights.length; ++index) {
      const value: number = mesh.reliefWeights[index]!;
      if (value < 0)
        collector.push(
          "range",
          `${path}.reliefWeights[${index}]`,
          "relief weights must be nonnegative",
          value,
        );
    }
  }

  if (mesh.indices !== null) {
    validateTupleBuffer(mesh.indices, 3, `${path}.indices`, collector);
    for (let i: number = 0; i < mesh.indices.length; ++i) {
      const index: number = mesh.indices[i]!;
      const valid: boolean =
        Number.isInteger(index) && index >= 0 && index < vertexCount;
      if (!valid)
        collector.push(
          "range",
          `${path}.indices[${i}]`,
          `index must be an integer vertex reference in [0, ${vertexCount - 1}], but was ${index}`,
          index,
        );
    }
  }

  if (mesh.skin !== null)
    validateMeshSkin(
      mesh.skin,
      vertexCount,
      `${path}.skin`,
      boneNames,
      collector,
    );
  if (mesh.partSkin !== undefined) {
    if (mesh.skin !== null)
      collector.push(
        "type",
        `${path}.partSkin`,
        "a mesh binds through its skin or its partSkin, never both",
        mesh.partSkin,
      );
    // The joints name the owning model's parts, which the model judges.
    validateSkinInfluences(
      mesh.partSkin,
      mesh.partSkin.joints.length,
      vertexCount,
      `${path}.partSkin`,
      collector,
    );
  }

  if (mesh.targets !== undefined)
    validateMeshTargets(
      mesh.targets,
      vertexCount,
      `${path}.targets`,
      boneNames,
      collector,
    );

  // Tier-5 topology (#1183): 2-manifold + consistent winding over the welded
  // surface. Self-guards on the buffers this function already reports, so it
  // never reads a malformed index. Watertightness is not demanded here: an
  // open mesh (plane, decal) is a valid model geometry.
  appendMeshTopology(mesh, path, collector, false);
}
