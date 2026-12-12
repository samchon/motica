import type {
  AutoMovieHumanoidBone,
  IAutoMovieHelperBone,
  IAutoMovieHelperPose,
  IAutoMovieJointAxes,
  IAutoMovieMesh,
  IAutoMovieMeshContact,
  IAutoMovieMeshMorphTarget,
  IAutoMovieMeshSkin,
  IAutoMovieResolvedBone,
} from "@automovie/interface";

import type { AutoMovieEngineImplicitSkinning } from "../../skinning/AutoMovieEngineImplicitSkinning";
import type { IPostStrainMorph } from "../skinning/IPostStrainMorph";
import type { IPreparedSkinStrain } from "../skinning/IPreparedSkinStrain";
import { prepareSkinEvaluation } from "../skinning/prepareSkinEvaluation";
import { prepareSkinMeshInto } from "../skinning/prepareSkinMeshInto";
import { prepareSkinNormalSupport } from "../skinning/prepareSkinNormalSupport";
import { prepareSkinStrain } from "../skinning/prepareSkinStrain";
import type { IImplicitProjector } from "./IImplicitProjector";
import type { IPreparedImplicitContact } from "./IPreparedImplicitContact";
import { prepareImplicitRegions } from "./prepareImplicitRegions";

/**
 * Reconstruct a skinned surface and resolve contact when requested.
 * Return the sparse posed shifts and each moved vertex's rest
 * displacement, the posed shift carried back by the inverse of skinning's
 * linear part there.
 *
 * Skinning is affine in the rest position for fixed weights, so skinning the
 * rest positions plus the displacement lands each moved vertex exactly on its
 * projection.
 *
 * @returns Shared model data. Contact alone skins overlapping regions.
 *   Strain uses driven targets. Contact and normals use the resulting
 *   surface plus the remaining expression displacement.
 */
export function prepareMeshContact(
  mesh: IAutoMovieMesh,
  rest: readonly IAutoMovieResolvedBone[],
  helpers?: readonly IAutoMovieHelperBone[],
  jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
): AutoMovieEngineImplicitSkinning.IMeshContact {
  const empty: AutoMovieEngineImplicitSkinning.IDisplacement = {
    regions: 0,
    vertices: new Int32Array(0),
    positions: new Float64Array(0),
    shifts: new Float64Array(0),
  };
  const contact: IAutoMovieMeshContact | undefined = mesh.contact;
  const strain: ReturnType<typeof prepareSkinStrain> | undefined =
    mesh.skin?.strain === undefined ? undefined : prepareSkinStrain(mesh);
  if (contact === undefined && strain === undefined)
    throw new Error("Mesh contact needs a mesh with contact or strain.");
  const carriers: number[] = (contact?.carriers ?? []).map(
    (bone: AutoMovieHumanoidBone): number => {
      const index: number = rest.findIndex(
        (b: IAutoMovieResolvedBone): boolean => b.bone === bone,
      );
      if (index < 0)
        throw new Error(`Mesh contact's carrier ${bone} is not a rest bone.`);
      return index;
    },
  );
  const prepared: IPreparedImplicitContact | undefined =
    contact === undefined
      ? undefined
      : prepareImplicitRegions({
          regions: contact.regions,
          carriers,
          restBones: rest,
          restPositions: mesh.positions,
          vertexRegions: contact.vertexRegions,
          pairs: contact.pairs,
          clearance: contact.clearance,
        });
  const membersByRegion: readonly Int32Array[] = prepared?.members ?? [];
  const pieces: (IAutoMovieMesh | null)[] =
    strain === undefined && contact !== undefined
      ? restrictRegions(mesh, contact, membersByRegion)
      : [];
  const size: number = membersByRegion.reduce(
    (max: number, list: Int32Array): number => Math.max(max, list.length),
    0,
  );
  return { instantiate };

  function instantiate(
    axes:
      | Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>
      | undefined = jointAxes,
  ): AutoMovieEngineImplicitSkinning.IProjectMeshContact {
    const projector: IImplicitProjector | undefined = prepared?.instantiate();
    const reconstruct: ReturnType<IPreparedSkinStrain["instantiate"]> | undefined =
      strain?.instantiate();
    const place: ReturnType<typeof prepareSkinEvaluation> =
      prepareSkinEvaluation(mesh, rest, helpers, axes);
    const skins: (ReturnType<typeof prepareSkinMeshInto> | null)[] = pieces.map(
      (
        piece: IAutoMovieMesh | null,
      ): ReturnType<typeof prepareSkinMeshInto> | null =>
        piece === null ? null : prepareSkinMeshInto(piece, rest, helpers, axes),
    );
    const local: Float64Array = new Float64Array(
      reconstruct === undefined ? 3 * size : mesh.positions.length,
    );
    const union: Int32Array | undefined =
      reconstruct === undefined || !projector
        ? undefined
        : new Int32Array(mesh.positions.length / 3);
    const positions: Float64Array = new Float64Array(mesh.positions.length);
    let matrices: Float64Array = new Float64Array(0);
    let derivatives: Float64Array | undefined;
    let slots: Int32Array | undefined;
    let rotationBuffer: Float64Array | undefined;
    let extraRotations: Float64Array | undefined;
    let support: ReturnType<typeof prepareSkinNormalSupport> | undefined;
    let vectors: Float64Array | undefined;
    return (
      posed: readonly IAutoMovieResolvedBone[],
      driven?: readonly (number | undefined)[],
      helperPoses?: readonly IAutoMovieHelperPose[],
      normals?: Float64Array,
      readResolved?: () => readonly (number | undefined)[],
    ): AutoMovieEngineImplicitSkinning.IDisplacement => {
      const touching: boolean = projector?.place(posed) ?? false;
      const regions: number = touching ? projector!.needed.length : 0;
      let evaluate: ReturnType<typeof place> | undefined;
      let rotations: Float64Array | undefined;
      let selected: Int32Array;
      let extraCount: number = 0;
      const output: Float64Array | undefined =
        strain === undefined || mesh.normals === null ? undefined : normals;
      const resolved: readonly (number | undefined)[] | undefined =
        (touching || output) && readResolved ? readResolved() : driven;
      let residual: IPostStrainMorph | undefined;
      if (reconstruct !== undefined) {
        if (resolved && resolved !== driven) {
          const weights: number[] = [];
          let active: boolean = false;
          for (let i: number = 0; i < (mesh.targets?.length ?? 0); ++i) {
            const delta: number = (resolved[i] ?? 0) - (driven?.[i] ?? 0);
            weights.push(delta);
            if (delta !== 0) active = true;
          }
          if (active)
            residual = {
              weights,
              vectors: vectors ??= new Float64Array(positions.length),
            };
        }
        evaluate = place(posed, helperPoses, residual);
        reconstruct(
          positions,
          (
            vertices: Int32Array,
            out: Float64Array,
            offsets: Int32Array,
          ): void => {
            selected = vertices;
            if (touching && union !== undefined) {
              union.set(vertices);
              let count: number = vertices.length;
              for (const r of projector!.needed)
                for (const v of membersByRegion[r]!)
                  if (offsets[v] === -1) union[count++] = v;
              selected = union.subarray(0, count);
            }
            local.fill(0);
            if (output && mesh.skin!.method === "dual-quaternion" && helpers?.length)
              rotations = rotationBuffer ??= new Float64Array(out.length);
            evaluate!(selected, out, local, driven, rotations);
            positions.set(local);
            derivatives = out;
            slots = offsets;
          },
        );
        // Add the same posed expression to both surfaces. Only the strain
        // and contact correction belongs in the returned sparse target.
        if (residual)
          for (const v of selected!)
            for (let d: number = 0; d < 3; ++d) {
              const k: number = 3 * v + d;
              const delta: number = residual.vectors[k]!;
              positions[k] = positions[k]! + delta;
              local[k] = local[k]! + delta;
            }
        if (touching) {
          const contactShift: AutoMovieEngineImplicitSkinning.IProjection =
            projector!.project(positions);
          for (let i: number = 0; i < contactShift.vertices.length; ++i)
            for (let d: number = 0; d < 3; ++d) {
              const k: number = 3 * contactShift.vertices[i]! + d;
              positions[k] = positions[k]! + contactShift.shifts[3 * i + d]!;
            }
        }
        // A vertex may have moved in both projections. Invert its total once.
        const moved: number[] = [];
        for (let i: number = 0; i < positions.length; i += 3)
          if (
            positions[i] !== local[i] ||
            positions[i + 1] !== local[i + 1] ||
            positions[i + 2] !== local[i + 2]
          )
            moved.push(i / 3);
        if (!moved.length) return { ...empty, regions };
        const affected: Int32Array | undefined = output
          ? (support ??= prepareSkinNormalSupport(strain!.vertex, strain!.faces))(
              moved,
              selected!,
              slots!,
              readBoundary,
              positions,
              output,
            )
          : undefined;
        const delta: Float64Array = new Float64Array(3 * moved.length);
        for (let i: number = 0; i < moved.length; ++i)
          for (let d: number = 0; d < 3; ++d) {
            const k: number = 3 * moved[i]! + d;
            delta[3 * i + d] = positions[k]! - local[k]!;
          }
        return invert(Int32Array.from(moved), delta, affected);
      }
      if (!touching || projector === undefined) return empty;
      for (const r of projector.needed) {
        const skin: ReturnType<typeof prepareSkinMeshInto> | null =
          skins[r] ?? null;
        if (skin === null) continue;
        skin(posed, local, resolved, helperPoses);
        const members: Int32Array = membersByRegion[r]!;
        for (let i: number = 0; i < members.length; ++i) {
          const at: number = 3 * members[i]!;
          positions[at] = local[3 * i]!;
          positions[at + 1] = local[3 * i + 1]!;
          positions[at + 2] = local[3 * i + 2]!;
        }
      }
      const { vertices, shifts } = projector.project(positions);
      return invert(vertices, shifts);

      // Additional boundary points follow the same posed transforms.
      // Their prefix needs inverse skinning, the rest only a position.
      function readBoundary(
        vertices: Int32Array,
        count: number,
        needed: Uint8Array,
      ): void {
        extraCount = count;
        if (matrices.length < 9 * count) matrices = new Float64Array(9 * count);
        if (rotations && (!extraRotations || extraRotations.length < 9 * count))
          extraRotations = new Float64Array(9 * count);
        evaluate!(
          vertices,
          matrices.subarray(0, 9 * count),
          positions,
          driven,
          rotations ? extraRotations!.subarray(0, 9 * count) : undefined,
          needed,
        );
        if (residual)
          for (const vertex of vertices) {
            if (!needed[vertex]) continue;
            for (let d: number = 0; d < 3; ++d) {
              const index: number = 3 * vertex + d;
              positions[index] = positions[index]! + residual.vectors[index]!;
            }
          }
      }

      function invert(
        vertices: Int32Array,
        shifts: Float64Array,
        normalVertices?: Int32Array,
      ): AutoMovieEngineImplicitSkinning.IDisplacement {
        if (vertices.length === 0) return { ...empty, regions };
        if (!output) {
          const missing: Int32Array = slots === undefined
            ? vertices
            : vertices.filter((vertex: number): boolean => slots![vertex] === -1);
          extraCount = missing.length;
          if (matrices.length < 9 * extraCount)
            matrices = new Float64Array(9 * extraCount);
          if (extraCount) (evaluate ?? place(posed, helperPoses))(missing, matrices);
        }
        const displacements: Float64Array = new Float64Array(shifts.length);
        // Source indices increase. Read the canonical normal of every
        // attribute copy before overwriting its first occurrence.
        let next: number = extraCount;
        let moving: number = vertices.length - 1;
        const affected: Int32Array = normalVertices ?? vertices;
        for (let at: number = affected.length - 1; at >= 0; --at) {
          const v: number = affected[at]!;
          const slot: number = slots?.[v] ?? -1;
          const source: number = output ? strain!.vertex[v]! : v;
          const base: number = slot === -1 ? 9 * --next : slot;
          solve(
            slot === -1 ? matrices : derivatives!,
            base,
            shifts,
            v === vertices[moving] ? 3 * moving-- : -1,
            displacements,
            v,
            source,
            output,
            slot === -1 && rotations ? extraRotations : rotations,
          );
        }
        if (output && resolved)
          mesh.targets?.forEach((target: IAutoMovieMeshMorphTarget, i: number): void => {
            const gain: number = resolved[i] ?? 0;
            if (!gain || target.normals === null) return;
            for (let k: number = 0; k < target.normals.length; k += 3) {
              const p: number = 3 * (target.indices?.[k / 3] ?? k / 3);
              for (let d: number = 0; d < 3; ++d)
                output[p + d] = output[p + d]! - gain * target.normals[k + d]!;
            }
          });
        return { regions, vertices, positions: displacements, shifts, normalVertices };
      }
    };
  }

  /** Scatter every target once, preserving its resolved weight index. */
  function restrictRegions(
    mesh: IAutoMovieMesh,
    contact: IAutoMovieMeshContact,
    members: readonly Int32Array[],
  ): (IAutoMovieMesh | null)[] {
    const skin: IAutoMovieMeshSkin | null = mesh.skin;
    if (skin === null) throw new Error("Mesh contact needs a skinned mesh.");
    const local: Int32Array = new Int32Array(contact.vertexRegions.length).fill(
      -1,
    );
    const pieces: (IAutoMovieMesh | null)[] = members.map(
      (list: Int32Array): IAutoMovieMesh | null => {
        if (list.length === 0) return null;
        const positions: number[] = [];
        const boneIndices: number[] = [];
        const weights: number[] = [];
        list.forEach((v: number, i: number): void => {
          local[v] = i;
          for (let k: number = 0; k < 3; ++k)
            positions.push(mesh.positions[3 * v + k]!);
          for (let k: number = 0; k < 4; ++k) {
            boneIndices.push(skin.boneIndices[4 * v + k]!);
            weights.push(skin.weights[4 * v + k]!);
          }
        });
        return {
          positions,
          normals: null,
          indices: null,
          uvs: null,
          skin: { ...skin, boneIndices, weights },
          targets: [],
        };
      },
    );
    for (const target of mesh.targets ?? []) {
      for (const piece of pieces)
        if (piece !== null)
          piece.targets!.push({
            name: target.name,
            indices: [],
            positions: [],
            normals: null,
          });
      for (let k: number = 0; k < target.positions.length; k += 3) {
        const v: number = target.indices?.[k / 3] ?? k / 3;
        if (local[v] === -1) continue;
        const targets: IAutoMovieMeshMorphTarget[] =
          pieces[contact.vertexRegions[v]!]!.targets!;
        const dest: IAutoMovieMeshMorphTarget = targets[targets.length - 1]!;
        dest.indices!.push(local[v]!);
        dest.positions.push(
          target.positions[k]!,
          target.positions[k + 1]!,
          target.positions[k + 2]!,
        );
      }
    }
    return pieces;
  }

  /** Solve the 3 x 3 system at `m[base]` for `b[at]` by Cramer's rule. */
  function solve(
    m: Float64Array,
    base: number,
    b: Float64Array,
    at: number,
    out: Float64Array,
    vertex: number,
    source: number,
    normals: Float64Array | undefined,
    rotations: Float64Array | undefined,
  ): void {
    const a00: number = m[base]!;
    const a01: number = m[base + 1]!;
    const a02: number = m[base + 2]!;
    const a10: number = m[base + 3]!;
    const a11: number = m[base + 4]!;
    const a12: number = m[base + 5]!;
    const a20: number = m[base + 6]!;
    const a21: number = m[base + 7]!;
    const a22: number = m[base + 8]!;
    const c00: number = a11 * a22 - a12 * a21;
    const c01: number = a12 * a20 - a10 * a22;
    const c02: number = a10 * a21 - a11 * a20;
    const determinant: number = a00 * c00 + a01 * c01 + a02 * c02;
    if (determinant === 0)
      throw new Error("Mesh contact met a singular skinning transform.");
    const c10: number = a02 * a21 - a01 * a22;
    const c11: number = a00 * a22 - a02 * a20;
    const c12: number = a01 * a20 - a00 * a21;
    const c20: number = a01 * a12 - a02 * a11;
    const c21: number = a02 * a10 - a00 * a12;
    const c22: number = a00 * a11 - a01 * a10;
    if (at >= 0) {
      const x: number = b[at]!;
      const y: number = b[at + 1]!;
      const z: number = b[at + 2]!;
      out[at] = (c00 * x + c10 * y + c20 * z) / determinant;
      out[at + 1] = (c01 * x + c11 * y + c21 * z) / determinant;
      out[at + 2] = (c02 * x + c12 * y + c22 * z) / determinant;
    }
    if (!normals) return;
    const i: number = 3 * source;
    const j: number = 3 * vertex;
    const nx: number = normals[i]!;
    const ny: number = normals[i + 1]!;
    const nz: number = normals[i + 2]!;
    if (!nx && !ny && !nz) {
      for (let d: number = 0; d < 3; ++d)
        normals[j + d] = mesh.normals![j + d]!;
      return;
    }
    // Undo the direction transform used by the shader. Linear skinning
    // uses the blended matrix. Dual quaternions use only its rotation.
    let u: number;
    let v: number;
    let w: number;
    if (rotations) {
      u = rotations[base]! * nx + rotations[base + 3]! * ny + rotations[base + 6]! * nz;
      v = rotations[base + 1]! * nx + rotations[base + 4]! * ny + rotations[base + 7]! * nz;
      w = rotations[base + 2]! * nx + rotations[base + 5]! * ny + rotations[base + 8]! * nz;
    } else {
      u = (c00 * nx + c10 * ny + c20 * nz) / determinant;
      v = (c01 * nx + c11 * ny + c21 * nz) / determinant;
      w = (c02 * nx + c12 * ny + c22 * nz) / determinant;
    }
    const unit: number = 1 / Math.hypot(u, v, w);
    normals[j] = unit * u;
    normals[j + 1] = unit * v;
    normals[j + 2] = unit * w;
  }
}
