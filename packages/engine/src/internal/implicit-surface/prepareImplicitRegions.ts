import type {
  IAutoMovieImplicitRegion,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
} from "@automovie/interface";

import type { AutoMovieEngineImplicitSkinning } from "../../skinning/AutoMovieEngineImplicitSkinning";
import type { IImplicitProjector } from "./IImplicitProjector";
import type { IPreparedImplicitContact } from "./IPreparedImplicitContact";
import { prepareImplicitGrid } from "./prepareImplicitGrid";

/**
 * Prepare the contact projection of implicit skinning: posed vertices of one
 * region that another region's field invades move out onto the two fields'
 * crease. This constrains vertices, not the chords of a coarse triangulation.
 *
 * Derived: Vaillant et al. 2013, sections 3 to 5. Each region's field rides
 * the bone that carries it rigidly. A vertex the union of the fields invades
 * marches out of the invading field and stops where the union's gradient
 * turns sharply, which is the crease `f_A = F`, `F` being the largest of the
 * other regions' fields: both regions' invaded vertices reach it from either
 * side.
 *
 * Own: a vertex of region A moves by Newton steps on
 * `d(x) = F(x) - f_A(x)` down to `max(d_rest, -c |grad d|)`, `d_rest` being
 * its value at rest and `c` the clearance. Stopping `c` short of the shared
 * crease, to first order, leaves room for both tessellations' chords. A
 * vertex already past the crease at rest, as near a joint the two fields
 * share, holds its rest value instead, so the rest pose moves nothing and the
 * move grows continuously from zero. The result depends on the pose alone.
 *
 * @param input.clearance Each side's gap to the crease, metres.
 * @returns The member lists and an independent projector per instance.
 */
export function prepareImplicitRegions(
  input: AutoMovieEngineImplicitSkinning.IContactInput,
): IPreparedImplicitContact {
  /** Newton's cap bounds a stall. A sub-micrometre step ends the march. */
  const ITERATIONS: number = 24;
  const CONVERGED: number = 1e-6;
  const { regions, carriers, restBones, pairs, clearance } = input;
  if (!(clearance >= 0))
    throw new Error("Implicit contact needs a nonnegative clearance.");
  const regionCount: number = regions.length;
  const members: number[][] = Array.from(
    { length: regionCount },
    (): number[] => [],
  );
  const partners: number[][] = Array.from(
    { length: regionCount },
    (): number[] => [],
  );
  for (const [a, b] of pairs) {
    if (a === b || a < 0 || b < 0 || a >= regionCount || b >= regionCount)
      throw new Error("Implicit contact pairs need two distinct regions.");
    partners[a]!.push(b);
    partners[b]!.push(a);
  }
  for (let v: number = 0; v < input.vertexRegions.length; ++v) {
    const region: number = input.vertexRegions[v]!;
    if (region >= 0 && partners[region]!.length > 0) members[region]!.push(v);
  }
  const lists: Int32Array[] = members.map(
    (list: number[]): Int32Array => Int32Array.from(list),
  );

  const restExcess: Float64Array = new Float64Array(input.vertexRegions.length);
  type Grid = ReturnType<typeof prepareImplicitGrid>;
  const grids: (Grid | null)[] = regions.map(
    (field: IAutoMovieImplicitRegion, r: number): Grid | null =>
      partners[r]!.length === 0 ? null : prepareImplicitGrid(field),
  );
  // The compact field has no support beyond its region's box. Use the same
  // gate at rest and in the pose, including when the region is far away.
  lists.forEach((list: Int32Array, self: number): void => {
    for (const v of list) {
      const x: number = input.restPositions[3 * v]!;
      const y: number = input.restPositions[3 * v + 1]!;
      const z: number = input.restPositions[3 * v + 2]!;
      let peak: number = 0;
      for (const r of partners[self]!)
        peak = Math.max(peak, grids[r]!(x, y, z));
      restExcess[v] = peak - grids[self]!(x, y, z);
    }
  });
  return { members: lists, instantiate };

  function instantiate(): IImplicitProjector {
    const active: number[][] = regions.map((): number[] => []);
    const needed: number[] = [];
    const by: number[] = [];
    const slopeOf: Float64Array = new Float64Array(3);
    // The rigid carry of each region from rest to the pose, identity until the
    // first pose.
    const turns: IAutoMovieQuaternion[] = regions.map(
      (): IAutoMovieQuaternion => ({ x: 0, y: 0, z: 0, w: 1 }),
    );
    const shifts: Float64Array = new Float64Array(3 * regionCount);
    const posedBounds: Float64Array = new Float64Array(6 * regionCount);
    const gradient: Float64Array = new Float64Array(3);

    /** Field of region `r` at posed `x`, its posed gradient into `out`. */
    function fieldAt(
      r: number,
      x: number,
      y: number,
      z: number,
      out: Float64Array,
    ): number {
      const q: IAutoMovieQuaternion = turns[r]!;
      // Back to rest: conj(q) (x - t).
      const px: number = x - shifts[3 * r]!;
      const py: number = y - shifts[3 * r + 1]!;
      const pz: number = z - shifts[3 * r + 2]!;
      rotate(-q.x, -q.y, -q.z, q.w, px, py, pz, point);
      const value: number = grids[r]!(point[0]!, point[1]!, point[2]!, gradient);
      rotate(q.x, q.y, q.z, q.w, gradient[0]!, gradient[1]!, gradient[2]!, out);
      return value;
    }
    const point: Float64Array = new Float64Array(3);
    const own: Float64Array = new Float64Array(3);
    const other: Float64Array = new Float64Array(3);

    /**
     * `d(x) = F(x) - f_self(x)` over the invading regions `by`, its gradient
     * into `out`.
     */
    const excess = (
      self: number,
      by: readonly number[],
      x: number,
      y: number,
      z: number,
      out: Float64Array,
    ): number => {
      let highest: number = -Infinity;
      for (const r of by) {
        const value: number = fieldAt(r, x, y, z, other);
        if (value > highest) {
          highest = value;
          out.set(other);
        }
      }
      const mine: number = fieldAt(self, x, y, z, own);
      out[0] = out[0]! - own[0]!;
      out[1] = out[1]! - own[1]!;
      out[2] = out[2]! - own[2]!;
      return highest - mine;
    };

    // A field's compact support extends into free space. Its bisector with
    // another field can therefore cut the skinned surface before contact.
    // Test the skinned members against the three axes carried by each region.
    // A gap wider than both margins on any one axis separates the two skins.
    // Derived from FCL's k-DOP interval overlap test:
    // https://github.com/flexible-collision-library/fcl/blob/be0f1b9b7ef219cecf5f5611c5a79e8577580e13/include/fcl/math/bv/kDOP-inl.h
    const slabs: Float64Array = new Float64Array(6 * regionCount);
    const bounded: Uint8Array = new Uint8Array(regionCount);
    const candidates: number[][] = regions.map((): number[] => []);
    const gap: number = 2 * clearance;

    /** Both parts use the same origin, so their common translation cancels. */
    function onAxes(
      q: IAutoMovieQuaternion,
      positions: ArrayLike<number>,
      v: number,
    ): void {
      rotate(
        -q.x,
        -q.y,
        -q.z,
        q.w,
        positions[3 * v]!,
        positions[3 * v + 1]!,
        positions[3 * v + 2]!,
        point,
      );
    }

    function bound(r: number, positions: ArrayLike<number>): void {
      const q: IAutoMovieQuaternion = turns[r]!;
      const start: number = 6 * r;
      slabs.fill(Infinity, start, start + 3);
      slabs.fill(-Infinity, start + 3, start + 6);
      for (const v of lists[r]!) {
        onAxes(q, positions, v);
        for (let k: number = 0; k < 3; ++k) {
          const i: number = start + k;
          slabs[i] = Math.min(slabs[i]!, point[k]!);
          slabs[i + 3] = Math.max(slabs[i + 3]!, point[k]!);
        }
      }
      for (let i: number = start; i < start + 3; ++i) {
        slabs[i] = slabs[i]! - gap;
        slabs[i + 3] = slabs[i + 3]! + gap;
      }
    }

    /** Each set bit denotes a plane all members so far lie outside. */
    function separates(
      frame: number,
      test: number,
      positions: ArrayLike<number>,
    ): boolean {
      // A field-only obstacle has no skinned samples to rule out contact.
      if (!lists[frame]!.length || !lists[test]!.length) return false;
      if (!bounded[frame]) {
        bound(frame, positions);
        bounded[frame] = 1;
      }
      const q: IAutoMovieQuaternion = turns[frame]!;
      let outside: number = 0b111111;
      for (const v of lists[test]!) {
        onAxes(q, positions, v);
        for (let k: number = 0; k < 3; ++k) {
          const i: number = 6 * frame + k;
          if (point[k]! >= slabs[i]!) outside &= ~(1 << k);
          if (point[k]! <= slabs[i + 3]!) outside &= ~(1 << (3 + k));
        }
        if (outside === 0) return false;
      }
      return true;
    }

    const overlap = (a: number, b: number): boolean => {
      for (let k: number = 0; k < 3; ++k)
        if (
          posedBounds[6 * a + 3 + k]! < posedBounds[6 * b + k]! ||
          posedBounds[6 * b + 3 + k]! < posedBounds[6 * a + k]!
        )
          return false;
      return true;
    };

    const place = (posedBones: readonly IAutoMovieResolvedBone[]): boolean => {
      for (const r of needed) active[r]!.length = 0;
      needed.length = 0;
      for (let r: number = 0; r < regionCount; ++r) {
        if (partners[r]!.length === 0) continue;
        const rest: IAutoMovieResolvedBone = restBones[carriers[r]!]!;
        const posed: IAutoMovieResolvedBone = posedBones[carriers[r]!]!;
        const q: IAutoMovieQuaternion = multiply(
          posed.worldRotation,
          conjugate(rest.worldRotation),
        );
        turns[r] = q;
        rotate(
          q.x,
          q.y,
          q.z,
          q.w,
          rest.worldPosition.x,
          rest.worldPosition.y,
          rest.worldPosition.z,
          point,
        );
        shifts[3 * r] = posed.worldPosition.x - point[0]!;
        shifts[3 * r + 1] = posed.worldPosition.y - point[1]!;
        shifts[3 * r + 2] = posed.worldPosition.z - point[2]!;
        const box: readonly number[] = regions[r]!.bounds;
        posedBounds.fill(Infinity, 6 * r, 6 * r + 3);
        posedBounds.fill(-Infinity, 6 * r + 3, 6 * r + 6);
        for (let corner: number = 0; corner < 8; ++corner) {
          rotate(
            q.x,
            q.y,
            q.z,
            q.w,
            box[corner & 1 ? 3 : 0]!,
            box[corner & 2 ? 4 : 1]!,
            box[corner & 4 ? 5 : 2]!,
            point,
          );
          for (let k: number = 0; k < 3; ++k) {
            const value: number = point[k]! + shifts[3 * r + k]!;
            posedBounds[6 * r + k] = Math.min(posedBounds[6 * r + k]!, value);
            posedBounds[6 * r + 3 + k] = Math.max(
              posedBounds[6 * r + 3 + k]!,
              value,
            );
          }
        }
      }

      for (const [a, b] of pairs) {
        if (!overlap(a, b)) continue;
        if (active[a]!.length === 0) needed.push(a);
        if (active[b]!.length === 0) needed.push(b);
        active[a]!.push(b);
        active[b]!.push(a);
      }
      return needed.length !== 0;
    };

    const project = (
      positions: ArrayLike<number>,
    ): AutoMovieEngineImplicitSkinning.IProjection => {
      const moved: number[] = [];
      const displacement: number[] = [];

      for (const r of needed) {
        candidates[r]!.length = 0;
        bounded[r] = 0;
      }
      for (const a of needed)
        for (const b of active[a]!) {
          if (b < a || separates(a, b, positions) || separates(b, a, positions))
            continue;
          candidates[a]!.push(b);
          candidates[b]!.push(a);
        }
      for (const self of needed) {
        if (candidates[self]!.length === 0) continue;
        for (const v of lists[self]!) {
          const rest: number = restExcess[v]!;
          const x0: number = positions[3 * v]!;
          const y0: number = positions[3 * v + 1]!;
          const z0: number = positions[3 * v + 2]!;
          by.length = 0;
          let cap: number = Infinity;
          for (const r of candidates[self]!) {
            if (!contains(posedBounds, 6 * r, x0, y0, z0)) continue;
            by.push(r);
            cap = Math.min(cap, regions[r]!.radius / 4);
          }
          if (by.length === 0) continue;
          let x: number = x0;
          let y: number = y0;
          let z: number = z0;
          for (let step: number = 0; step < ITERATIONS; ++step) {
            const d: number = excess(self, by, x, y, z, slopeOf);
            const gx: number = slopeOf[0]!;
            const gy: number = slopeOf[1]!;
            const gz: number = slopeOf[2]!;
            const norm2: number = gx * gx + gy * gy + gz * gz;
            if (!(norm2 > 0)) break;
            // Newton's step on d down to the larger of its rest value and
            // `clearance` short of the crease, at most the invading field's reach.
            const target: number =
              d - Math.max(rest, -clearance * Math.sqrt(norm2));
            if (!(target > 0)) break;
            let scale: number = target / norm2;
            const length: number = scale * Math.sqrt(norm2);
            if (length > cap) scale *= cap / length;
            x -= scale * gx;
            y -= scale * gy;
            z -= scale * gz;
            if (scale * Math.sqrt(norm2) < CONVERGED) break;
          }
          if (x === x0 && y === y0 && z === z0) continue;
          moved.push(v);
          displacement.push(x - x0, y - y0, z - z0);
        }
      }
      const order: number[] = moved
        .map((_: number, index: number): number => index)
        .sort((i: number, j: number): number => moved[i]! - moved[j]!);
      const vertices: Int32Array = new Int32Array(order.length);
      const result: Float64Array = new Float64Array(3 * order.length);
      order.forEach((index: number, at: number): void => {
        vertices[at] = moved[index]!;
        result[3 * at] = displacement[3 * index]!;
        result[3 * at + 1] = displacement[3 * index + 1]!;
        result[3 * at + 2] = displacement[3 * index + 2]!;
      });
      return { vertices, shifts: result };
    };
    return { place, needed, project };
  }

  function contains(
    bounds: ArrayLike<number>,
    offset: number,
    x: number,
    y: number,
    z: number,
  ): boolean {
    return (
      x >= bounds[offset]! &&
      x <= bounds[offset + 3]! &&
      y >= bounds[offset + 1]! &&
      y <= bounds[offset + 4]! &&
      z >= bounds[offset + 2]! &&
      z <= bounds[offset + 5]!
    );
  }

  function rotate(
    qx: number,
    qy: number,
    qz: number,
    qw: number,
    px: number,
    py: number,
    pz: number,
    out: Float64Array,
  ): void {
    const tx: number = 2 * (qy * pz - qz * py);
    const ty: number = 2 * (qz * px - qx * pz);
    const tz: number = 2 * (qx * py - qy * px);
    out[0] = px + qw * tx + (qy * tz - qz * ty);
    out[1] = py + qw * ty + (qz * tx - qx * tz);
    out[2] = pz + qw * tz + (qx * ty - qy * tx);
  }

  function conjugate(q: IAutoMovieQuaternion): IAutoMovieQuaternion {
    return { x: -q.x, y: -q.y, z: -q.z, w: q.w };
  }

  function multiply(
    a: IAutoMovieQuaternion,
    b: IAutoMovieQuaternion,
  ): IAutoMovieQuaternion {
    return {
      x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
      y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
      z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
      w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    };
  }
}
