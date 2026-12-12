import type { IAutoMovieImplicitRegion } from "@automovie/interface";

import { compactField } from "./compactField";
import { evaluateHermiteField } from "./evaluateHermiteField";

/**
 * Sample one rigid compact field once in its rest box, including its three
 * derivative channels (Vaillant et al. 2013, sections 4.1 and 6). Each axis
 * has 32 samples. The bounding planes pass through the outer sample nodes.
 *
 * Trilinear sampling follows PBRT v4's SampledGrid::Lookup. The eight nodes
 * share weights across channels. A point outside the field's box has zero
 * value and gradient, also when reached during a projection step.
 * https://github.com/mmp/pbrt-v4/blob/20e41fd83789f12550e2c31b2047898c9e20e46c/src/pbrt/util/containers.h#L784-L800
 */
export function prepareImplicitGrid(
  field: IAutoMovieImplicitRegion,
): (x: number, y: number, z: number, gradient?: Float64Array) => number {
  const size: number = 32;
  const last: number = size - 1;
  const box: readonly number[] = field.bounds;
  const x0: number = box[0]!;
  const y0: number = box[1]!;
  const z0: number = box[2]!;
  const sx: number = last / (box[3]! - x0);
  const sy: number = last / (box[4]! - y0);
  const sz: number = last / (box[5]! - z0);
  const grid: Float32Array = new Float32Array(4 * size ** 3);
  const slope: Float64Array = new Float64Array(1);
  const normal: Float64Array = new Float64Array(3);
  let at: number = 0;
  for (let k: number = 0; k < size; ++k)
    for (let j: number = 0; j < size; ++j)
      for (let i: number = 0; i < size; ++i) {
        const distance: number = evaluateHermiteField(
          field, x0 + i / sx, y0 + j / sy, z0 + k / sz, normal,
        );
        grid[at++] = compactField(distance, field.radius, slope);
        for (let d: number = 0; d < 3; ++d)
          grid[at++] = normal[d]! * slope[0]!;
      }

  return (x: number, y: number, z: number, gradient?: Float64Array): number => {
    // Project onto the carrier axes before testing the box, as in
    // three.js OBB.containsPoint. The caller already needs those local
    // coordinates to look up the field.
    // https://github.com/mrdoob/three.js/blob/ff444bfabf7656fd279d354d2d3905ac52fc2449/examples/jsm/math/OBB.js#L178-L189
    if (x < x0 || y < y0 || z < z0 || x > box[3]! || y > box[4]! || z > box[5]!) {
      gradient?.fill(0);
      return 0;
    }
    const u: number = (x - x0) * sx;
    const v: number = (y - y0) * sy;
    const w: number = (z - z0) * sz;
    const i: number = Math.min(Math.floor(u), last - 1);
    const j: number = Math.min(Math.floor(v), last - 1);
    const k: number = Math.min(Math.floor(w), last - 1);
    const dx: number = u - i;
    const dy: number = v - j;
    const dz: number = w - k;
    const start: number = 4 * (i + size * (j + size * k));
    let value: number = 0;
    gradient?.fill(0);
    for (let corner: number = 0; corner < 8; ++corner) {
      const offset: number = start + (corner & 1 ? 4 : 0) +
        (corner & 2 ? 4 * size : 0) + (corner & 4 ? 4 * size * size : 0);
      const weight: number = (corner & 1 ? dx : 1 - dx) *
        (corner & 2 ? dy : 1 - dy) * (corner & 4 ? dz : 1 - dz);
      value += weight * grid[offset]!;
      if (gradient !== undefined)
        for (let d: number = 0; d < 3; ++d)
          gradient[d] = gradient[d]! + weight * grid[offset + 1 + d]!;
    }
    return value;
  };
}
