import type { IAutoMovieImplicitRegion } from "@automovie/interface";

import type { IHermiteField } from "./IHermiteField";
import { fitHermiteField } from "./fitHermiteField";

/**
 * Fit one region's compactly supported field to its rest vertices.
 *
 * Derived: Vaillant et al. 2013, section 4.1. Centres are spread over the
 * region's vertices; at each end of the carrying bone segment that is a joint
 * with a neighbouring region, the region drops vertices whose projection on
 * the segment falls within `h = 0.05` of that end or beyond it, where the
 * neighbour's field takes over, and closes the end by one centre on the
 * segment's line, past the joint by the distance from the joint to the
 * region's nearest vertex, its normal along the segment outward. A free end,
 * such as a limb's tip, keeps its vertices and needs no closure. The support
 * radius is the largest distance from the segment, or from the centres' mean
 * without one, to a sampled centre.
 *
 * Own: farthest-point sampling stands for the paper's Poisson disk sampling;
 * both spread the centres evenly, and farthest-point sampling is
 * deterministic.
 *
 * @param positions Rest positions, `[x, y, z, ...]`, metres.
 * @param normals Rest unit vertex normals, laid out as `positions`.
 * @param vertices The region's vertices.
 * @param segment The bone segment `[x0, y0, z0, x1, y1, z1]` that carries
 *   the region, or null for a closed part.
 * @param joined Whether the segment's start and end are joints with a
 *   neighbouring region.
 * @param samples How many vertices to sample, before the closing centres.
 * @returns The region's field, or null when too few vertices remain or the
 *   centres leave the fit singular.
 */
export function fitImplicitRegion(
  positions: ArrayLike<number>,
  normals: ArrayLike<number>,
  vertices: ArrayLike<number>,
  segment: ArrayLike<number> | null,
  joined: readonly [boolean, boolean],
  samples: number,
): IAutoMovieImplicitRegion | null {
  const kept: number[] = [];
  const axis: number[] = [0, 0, 0];
  let length2: number = 0;
  if (segment !== null) {
    for (let k: number = 0; k < 3; ++k) axis[k] = segment[3 + k]! - segment[k]!;
    length2 = axis[0]! ** 2 + axis[1]! ** 2 + axis[2]! ** 2;
  }
  for (let at: number = 0; at < vertices.length; ++at) {
    const v: number = vertices[at]!;
    if (segment !== null && length2 > 0) {
      const along: number =
        ((positions[3 * v]! - segment[0]!) * axis[0]! +
          (positions[3 * v + 1]! - segment[1]!) * axis[1]! +
          (positions[3 * v + 2]! - segment[2]!) * axis[2]!) /
        length2;
      if ((joined[0] && !(along > CULL)) || (joined[1] && !(along < 1 - CULL)))
        continue;
    }
    kept.push(v);
  }
  if (kept.length < 4) return null;

  // Farthest-point sampling, from the first kept vertex.
  const chosen: number[] = [kept[0]!];
  const nearest: Float64Array = new Float64Array(kept.length).fill(Infinity);
  while (chosen.length < Math.min(samples, kept.length)) {
    const last: number = chosen[chosen.length - 1]!;
    let farthest: number = -1;
    let reach: number = -1;
    for (let at: number = 0; at < kept.length; ++at) {
      const v: number = kept[at]!;
      const distance2: number =
        (positions[3 * v]! - positions[3 * last]!) ** 2 +
        (positions[3 * v + 1]! - positions[3 * last + 1]!) ** 2 +
        (positions[3 * v + 2]! - positions[3 * last + 2]!) ** 2;
      if (distance2 < nearest[at]!) nearest[at] = distance2;
      if (nearest[at]! > reach) {
        reach = nearest[at]!;
        farthest = v;
      }
    }
    if (reach <= 0) break;
    chosen.push(farthest);
  }

  const centres: number[] = [];
  const centreNormals: number[] = [];
  for (const v of chosen) {
    centres.push(positions[3 * v]!, positions[3 * v + 1]!, positions[3 * v + 2]!);
    centreNormals.push(normals[3 * v]!, normals[3 * v + 1]!, normals[3 * v + 2]!);
  }
  if (segment !== null && length2 > 0) {
    const length: number = Math.sqrt(length2);
    for (const [end, sign] of [
      [0, -1],
      [3, 1],
    ] as const) {
      if (!joined[end === 0 ? 0 : 1]) continue;
      let reach2: number = Infinity;
      for (let at: number = 0; at < vertices.length; ++at) {
        const v: number = vertices[at]!;
        reach2 = Math.min(
          reach2,
          (positions[3 * v]! - segment[end]!) ** 2 +
            (positions[3 * v + 1]! - segment[end + 1]!) ** 2 +
            (positions[3 * v + 2]! - segment[end + 2]!) ** 2,
        );
      }
      const reach: number = Math.sqrt(reach2);
      for (let k: number = 0; k < 3; ++k) {
        const outward: number = (sign * axis[k]!) / length;
        centres.push(segment[end + k]! + reach * outward);
        centreNormals.push(outward);
      }
    }
  }
  const field: IHermiteField | null = fitHermiteField(centres, centreNormals);
  if (field === null) return null;

  // The support radius: the farthest sampled centre from the segment, or from
  // the centres' mean.
  const mean: number[] = [0, 0, 0];
  for (const v of chosen)
    for (let k: number = 0; k < 3; ++k) mean[k] = mean[k]! + positions[3 * v + k]! / chosen.length;
  let radius: number = 0;
  for (const v of chosen) {
    let ox: number;
    let oy: number;
    let oz: number;
    if (segment !== null && length2 > 0) {
      const along: number = Math.min(
        1,
        Math.max(
          0,
          ((positions[3 * v]! - segment[0]!) * axis[0]! +
            (positions[3 * v + 1]! - segment[1]!) * axis[1]! +
            (positions[3 * v + 2]! - segment[2]!) * axis[2]!) /
            length2,
        ),
      );
      ox = segment[0]! + along * axis[0]!;
      oy = segment[1]! + along * axis[1]!;
      oz = segment[2]! + along * axis[2]!;
    } else {
      ox = mean[0]!;
      oy = mean[1]!;
      oz = mean[2]!;
    }
    radius = Math.max(
      radius,
      Math.hypot(
        positions[3 * v]! - ox,
        positions[3 * v + 1]! - oy,
        positions[3 * v + 2]! - oz,
      ),
    );
  }
  const bounds: number[] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let at: number = 0; at < centres.length; at += 3)
    for (let k: number = 0; k < 3; ++k) {
      bounds[k] = Math.min(bounds[k]!, centres[at + k]! - radius);
      bounds[3 + k] = Math.max(bounds[3 + k]!, centres[at + k]! + radius);
    }
  return {
    centres: Array.from(field.centres),
    alphas: Array.from(field.alphas),
    betas: Array.from(field.betas),
    radius,
    bounds,
  };
}

/** Derived: Vaillant et al. 2013, section 4.1, `h = 0.05`. */
const CULL: number = 0.05;
