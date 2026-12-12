import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGeometry,
} from "@automovie/engine";
import type { IAutoMovieMeshQueryHierarchy } from "@automovie/interface";

import type { IHumanContactBucket } from "./IHumanContactBucket";

/**
 * Group by box centre to keep one entry per occupied skin cell instead
 * of one per triangle. Each face belongs to exactly one bucket. Its full
 * extent contributes to the bucket, even when it spans several cells.
 * Open3D PointCloud::VoxelDownSampleAndTrace groups points by their
 * floored XYZ cell indices and retains source indices. Here each point
 * is a face box centre in a world-aligned grid with zero origin.
 * https://github.com/isl-org/Open3D/blob/2ce4f7e0270a53694e2be651496313256e453c89/cpp/open3d/geometry/PointCloud.cpp#L404-L448
 * The cell size only affects grouping, never search reach or precision.
 */
export function buildHumanContactBuckets(
  positions: ArrayLike<number>,
  indices: Int32Array,
  faces: Int32Array,
): IAutoMovieMeshQueryHierarchy<IHumanContactBucket> {
  const cellWidth: number = AutoMovieEngineFilmTolerance.SELF / 2;
  const buckets: Map<string, IHumanContactBucket> = new Map();
  const low: number[] = [];
  const high: number[] = [];
  const cell: number[] = [];
  for (const t of faces) {
    const a: number = 3 * indices[3 * t]!;
    const b: number = 3 * indices[3 * t + 1]!;
    const c: number = 3 * indices[3 * t + 2]!;
    for (let axis: number = 0; axis < 3; ++axis) {
      const x: number = positions[a + axis]!;
      const y: number = positions[b + axis]!;
      const z: number = positions[c + axis]!;
      low[axis] = Math.min(x, y, z);
      high[axis] = Math.max(x, y, z);
      cell[axis] = Math.floor((low[axis]! + high[axis]!) / (2 * cellWidth));
    }
    const key: string = cell.join(",");
    const bucket: IHumanContactBucket | undefined = buckets.get(key);
    if (bucket === undefined)
      buckets.set(key, { low: [...low], high: [...high], centre: [], faces: [t] });
    else {
      bucket.faces.push(t);
      for (let axis: number = 0; axis < 3; ++axis) {
        bucket.low[axis] = Math.min(bucket.low[axis]!, low[axis]!);
        bucket.high[axis] = Math.max(bucket.high[axis]!, high[axis]!);
      }
    }
  }
  for (const bucket of buckets.values())
    for (let axis: number = 0; axis < 3; ++axis)
      bucket.centre[axis] = (bucket.low[axis]! + bucket.high[axis]!) / 2;
  return AutoMovieEngineGeometry.buildMeshQueryHierarchy([...buckets.values()]);
}
