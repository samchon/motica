import type {
  IAutoMovieGeometryError,
  IAutoMoviePlanarPoint,
  IAutoMoviePlanarRegion,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { planarSegmentsMeet } from "../planar-intersection/planarSegmentsMeet";
import { pointInPlanarRing } from "../planar-intersection/pointInPlanarRing";
import { planarRingFailure } from "./planarRingFailure";

/**
 * Name a region's first defect: a defective ring, two rings that touch or
 * cross, a hole outside the outer ring or a hole inside another; null when the
 * region is valid.
 */
export function planarRegionFailure(
  region: IAutoMoviePlanarRegion,
  label: string,
): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null {
  const holes: ReadonlyArray<readonly IAutoMoviePlanarPoint[]> =
    region.holes ?? [];
  const labels: string[] = [
    `${label} outer ring`,
    ...holes.map(
      (_hole: readonly IAutoMoviePlanarPoint[], index: number): string =>
        `${label} hole[${index}]`,
    ),
  ];
  const loops: ReadonlyArray<readonly IAutoMoviePlanarPoint[]> = [
    region.outer,
    ...holes,
  ];
  function reject(index: number, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
    return refuseGeometry("mesh", reason, {
      path: index === 0 ? "$input.outer" : `$input.holes[${index - 1}]`,
      value: loops[index],
    });
  }
  for (let index: number = 0; index < loops.length; ++index) {
    const failure: string | null = planarRingFailure(
      loops[index]!,
      labels[index]!,
    );
    if (failure !== null) return reject(index, failure);
  }
  for (let left: number = 0; left + 1 < loops.length; ++left)
    for (let right: number = left + 1; right < loops.length; ++right) {
      const one: readonly IAutoMoviePlanarPoint[] = loops[left]!;
      const other: readonly IAutoMoviePlanarPoint[] = loops[right]!;
      for (let a: number = 0; a < one.length; ++a)
        for (let b: number = 0; b < other.length; ++b)
          if (
            planarSegmentsMeet(
              one[a]!,
              one[(a + 1) % one.length]!,
              other[b]!,
              other[(b + 1) % other.length]!,
            )
          )
            return reject(right, `${labels[left]} and ${labels[right]} touch or cross at edge ${a} and edge ${b}`);
    }
  for (let hole: number = 1; hole < loops.length; ++hole) {
    const probe: IAutoMoviePlanarPoint = loops[hole]![0]!;
    if (pointInPlanarRing(probe, loops[0]!) === false)
      return reject(hole, `${labels[hole]} must lie inside ${labels[0]}`);
    for (let other: number = 1; other < loops.length; ++other)
      if (other !== hole && pointInPlanarRing(probe, loops[other]!))
        return reject(hole, `${labels[hole]} must lie outside ${labels[other]}`);
  }
  return null;
}
