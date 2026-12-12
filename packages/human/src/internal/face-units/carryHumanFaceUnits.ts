import type { IAutoMovieMeshMorphTarget } from "@automovie/interface";

import type { IHumanThinPlateSpline } from "../thin-plate-spline/IHumanThinPlateSpline";
import type { IHumanFaceUnits } from "./IHumanFaceUnits";
import type { IHumanFaceUnitsBinding } from "./IHumanFaceUnitsBinding";
import type { IHumanFaceUnitsFollowers } from "./IHumanFaceUnitsFollowers";
import type { IHumanFaceUnitsSubdivision } from "./IHumanFaceUnitsSubdivision";

/**
 * Carry HM08's face targets onto a prepared skin through a binding, as MPFB2's
 * `FaceService.interpolate_targets` carries shape keys to a proxy: each
 * target's shifts are subdivided with the region (`subdivideHumanFaceUnits`),
 * and a bound vertex takes the weighted sum of its subdivided vertices'
 * shifts, here turned by
 * the matrix `A` of the thin-plate spline's affine part,
 * `delta(v) = A * sum_i w_i delta_i`, so a shift follows the stretch and turn
 * the whole face shares. The spline's kernel bends the map to a point at each
 * landmark, so its local derivative jumps there, most at the lips, where a
 * person's lips differ most from HM08's; a shift turned by it would kink
 * beside every landmark.
 *
 * Coincident skin vertices, the seam copies, take their mean shift so a seam
 * moves as one point. A follower then takes the weighted sum of its leaders'
 * shifts. Shifts below 1e-5 m are dropped, MPFB2's
 * `SIGNIFICANT_SHIFT_MINIMUM` of 0.0001 HM08 units, and each target stores
 * only its moved vertices (#5086), with the normal deltas of the moved
 * surface (`prepareHumanSkinTargetShape`).
 *
 * Reference: MakeHuman community, MPFB2 d9648f3,
 * `src/mpfb/services/faceservice.py` (GPL-3, read as an algorithm only):
 * `interpolate_targets`.
 *
 * @param units HM08's targets and region.
 * @param subdivision HM08's region subdivided.
 * @param binding The skin's face vertices bound to the warped region.
 * @param followers The skin vertices that follow bound ones.
 * @param spline The thin-plate spline from HM08's landmarks to the skin's.
 * @param coincident The first coincident vertex of each skin vertex.
 * @param shape Stores a target of the skin from its shifts
 *   (`prepareHumanSkinTargetShape`).
 * @param keep Which targets to carry, by name; all when omitted.
 * @returns One skin target per carried source target, in the source's order,
 *   named by it; a target that moves no vertex is omitted.
 */
export function carryHumanFaceUnits(
  units: IHumanFaceUnits,
  subdivision: IHumanFaceUnitsSubdivision,
  binding: IHumanFaceUnitsBinding,
  followers: IHumanFaceUnitsFollowers,
  spline: IHumanThinPlateSpline,
  coincident: Int32Array,
  shape: (
    shift: Float64Array,
    moved: readonly number[],
  ) => { indices: number[]; positions: number[]; normals: number[] },
  keep?: (name: string) => boolean,
): IAutoMovieMeshMorphTarget[] {
  const count: number = binding.vertices.length;
  const vertexCount: number = coincident.length;
  const linear: readonly number[] = spline.linear;

  // Coincident groups among the bound vertices.
  const groupOf: Int32Array = new Int32Array(count);
  const firsts: Map<number, number> = new Map();
  for (let n: number = 0; n < count; ++n) {
    const first: number = coincident[binding.vertices[n]!]!;
    const g: number | undefined = firsts.get(first);
    if (g === undefined) firsts.set(first, (groupOf[n] = firsts.size));
    else groupOf[n] = g;
  }
  const groupCount: number = firsts.size;
  // A fixed side of a seam fixes every copy. Apply the same share to
  // all incident targets before recomputing their displaced normals.
  const mobility: Float64Array = new Float64Array(groupCount).fill(1);
  if (binding.mobility !== undefined)
    for (let n: number = 0; n < count; ++n) {
      const g: number = groupOf[n]!;
      mobility[g] = Math.min(mobility[g]!, binding.mobility[n]!);
    }
  const groupStarts: Int32Array = new Int32Array(groupCount + 1);
  for (let n: number = 0; n < count; ++n) ++groupStarts[groupOf[n]! + 1]!;
  for (let g: number = 0; g < groupCount; ++g)
    groupStarts[g + 1]! += groupStarts[g]!;
  const groupMembers: Int32Array = new Int32Array(count);
  const groupNext: Int32Array = groupStarts.slice(0, groupCount);
  for (let n: number = 0; n < count; ++n)
    groupMembers[groupNext[groupOf[n]!]!++] = n;

  // Each region vertex's stencil entries, so a target spreads its shifts only
  // over the subdivided vertices they reach.
  const { stencilStarts, stencilSources, stencilWeights } = subdivision;
  const stencilCount: number = stencilStarts[subdivision.vertexCount]!;
  const spreadStarts: Int32Array = new Int32Array(units.vertexCount + 1);
  for (let k: number = 0; k < stencilCount; ++k)
    ++spreadStarts[stencilSources[k]! + 1]!;
  for (let u: number = 0; u < units.vertexCount; ++u)
    spreadStarts[u + 1]! += spreadStarts[u]!;
  const spreadVertex: Int32Array = new Int32Array(stencilCount);
  const spreadWeight: Float64Array = new Float64Array(stencilCount);
  const spreadNext: Int32Array = spreadStarts.slice(0, units.vertexCount);
  for (let v: number = 0; v < subdivision.vertexCount; ++v)
    for (let k: number = stencilStarts[v]!; k < stencilStarts[v + 1]!; ++k) {
      const at: number = spreadNext[stencilSources[k]!]!++;
      spreadVertex[at] = v;
      spreadWeight[at] = stencilWeights[k]!;
    }

  // Each subdivided vertex's binding entries, so a target visits only the
  // bound vertices its moved vertices reach.
  const sourceCount: number = subdivision.vertexCount;
  const entryCount: number = binding.starts[count]!;
  const bySourceStarts: Int32Array = new Int32Array(sourceCount + 1);
  for (let k: number = 0; k < entryCount; ++k)
    ++bySourceStarts[binding.sources[k]! + 1]!;
  for (let u: number = 0; u < sourceCount; ++u)
    bySourceStarts[u + 1]! += bySourceStarts[u]!;
  const bySourceVertex: Int32Array = new Int32Array(entryCount);
  const bySourceWeight: Float64Array = new Float64Array(entryCount);
  const sourceNext: Int32Array = bySourceStarts.slice(0, sourceCount);
  for (let n: number = 0; n < count; ++n)
    for (let k: number = binding.starts[n]!; k < binding.starts[n + 1]!; ++k) {
      const at: number = sourceNext[binding.sources[k]!]!++;
      bySourceVertex[at] = n;
      bySourceWeight[at] = binding.weights[k]!;
    }

  const spread: Float64Array = new Float64Array(3 * sourceCount);
  const spreadMarks: Uint8Array = new Uint8Array(sourceCount);
  const spreadVertices: number[] = [];
  const carried: Float64Array = new Float64Array(3 * count);
  const reached: Uint8Array = new Uint8Array(count);
  const reachedVertices: number[] = [];
  const sums: Float64Array = new Float64Array(3 * groupCount);
  const grouped: Uint8Array = new Uint8Array(groupCount);
  const groups: number[] = [];
  const shift: Float64Array = new Float64Array(3 * vertexCount);
  const targets: IAutoMovieMeshMorphTarget[] = [];
  for (const target of units.targets) {
    if (keep !== undefined && !keep(target.name)) continue;
    // Spread each moved region vertex's shift over the subdivided vertices.
    target.indices.forEach((u: number, r: number): void => {
      const x: number = target.deltas[3 * r]!;
      const y: number = target.deltas[3 * r + 1]!;
      const z: number = target.deltas[3 * r + 2]!;
      for (let k: number = spreadStarts[u]!; k < spreadStarts[u + 1]!; ++k) {
        const v: number = spreadVertex[k]!;
        const w: number = spreadWeight[k]!;
        if (spreadMarks[v] === 0) {
          spreadMarks[v] = 1;
          spreadVertices.push(v);
        }
        spread[3 * v]! += w * x;
        spread[3 * v + 1]! += w * y;
        spread[3 * v + 2]! += w * z;
      }
    });
    // Carry each subdivided shift to the bound vertices it reaches.
    for (const u of spreadVertices) {
      const x: number = spread[3 * u]!;
      const y: number = spread[3 * u + 1]!;
      const z: number = spread[3 * u + 2]!;
      spread.fill(0, 3 * u, 3 * u + 3);
      spreadMarks[u] = 0;
      for (
        let k: number = bySourceStarts[u]!;
        k < bySourceStarts[u + 1]!;
        ++k
      ) {
        const n: number = bySourceVertex[k]!;
        const w: number = bySourceWeight[k]!;
        if (reached[n] === 0) {
          reached[n] = 1;
          reachedVertices.push(n);
        }
        carried[3 * n]! += w * x;
        carried[3 * n + 1]! += w * y;
        carried[3 * n + 2]! += w * z;
      }
    }
    spreadVertices.length = 0;
    // Turn by the spline's affine part, then average over coincident copies.
    for (const n of reachedVertices) {
      const sx: number = carried[3 * n]!;
      const sy: number = carried[3 * n + 1]!;
      const sz: number = carried[3 * n + 2]!;
      const g: number = groupOf[n]!;
      if (grouped[g] === 0) {
        grouped[g] = 1;
        groups.push(g);
      }
      sums[3 * g]! += linear[0]! * sx + linear[1]! * sy + linear[2]! * sz;
      sums[3 * g + 1]! += linear[3]! * sx + linear[4]! * sy + linear[5]! * sz;
      sums[3 * g + 2]! += linear[6]! * sx + linear[7]! * sy + linear[8]! * sz;
      carried.fill(0, 3 * n, 3 * n + 3);
      reached[n] = 0;
    }
    reachedVertices.length = 0;
    const movedVertices: number[] = [];
    for (const g of groups) {
      const size: number = groupStarts[g + 1]! - groupStarts[g]!;
      const dx: number = sums[3 * g]! * mobility[g]! / size;
      const dy: number = sums[3 * g + 1]! * mobility[g]! / size;
      const dz: number = sums[3 * g + 2]! * mobility[g]! / size;
      sums.fill(0, 3 * g, 3 * g + 3);
      grouped[g] = 0;
      if (dx * dx + dy * dy + dz * dz < 1e-10) continue;
      for (let q: number = groupStarts[g]!; q < groupStarts[g + 1]!; ++q) {
        const v: number = binding.vertices[groupMembers[q]!]!;
        shift[3 * v] = dx;
        shift[3 * v + 1] = dy;
        shift[3 * v + 2] = dz;
        movedVertices.push(v);
      }
    }
    groups.length = 0;
    followers.vertices.forEach((v: number, n: number): void => {
      let dx: number = 0;
      let dy: number = 0;
      let dz: number = 0;
      for (
        let k: number = followers.starts[n]!;
        k < followers.starts[n + 1]!;
        ++k
      ) {
        const leader: number = followers.leaders[k]!;
        const w: number = followers.weights[k]!;
        dx += w * shift[3 * leader]!;
        dy += w * shift[3 * leader + 1]!;
        dz += w * shift[3 * leader + 2]!;
      }
      if (dx * dx + dy * dy + dz * dz < 1e-10) return;
      shift[3 * v] = dx;
      shift[3 * v + 1] = dy;
      shift[3 * v + 2] = dz;
      movedVertices.push(v);
    });
    if (movedVertices.length === 0) continue;

    targets.push({ name: target.name, ...shape(shift, movedVertices) });

    // Clear the target's shifts.
    for (const v of movedVertices) shift.fill(0, 3 * v, 3 * v + 3);
  }
  return targets;
}
