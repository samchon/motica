import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineLoftChain,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanFootPath,
  IAutoMovieHumanFootSurface,
} from "@automovie/interface";

/**
 * Copy the retained phase samples into physical metres and measure their
 * projected extents and cyclic chord-polygon perimeter. These are sampled
 * descriptors, not continuous loft extrema or exact curve arclength.
 *
 * @evidence contracts/common.md#principled-implementation Every emitted point is Loft.ring at the retained chain, station and phase, with the caller's one unit conversion.
 * @evidence contracts/common.md#clear-and-simple-design Material addresses accompany points; sampled extents and normalized cyclic chord lengths serve display metadata only.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Refuses collapsed or overflowing paths instead of inventing a ring or flattening its source.
 * @evidence contracts/common.md#meaningful-documentation Distinguishes calibration station and physical coordinates, and sampled polygon measurements from continuous extrema and arclength.
 * @evidence contracts/performance.md#efficient-algorithms Uses linear passes over the small retained phase set.
 * @evidence contracts/performance.md#reuse-equivalent-work Reuses the retained samples for projected extents, chord perimeter and display coordinates.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns owned small arrays without retaining the source calibration or sampler.
 */
export function humanFootPath(
  address: IAutoMovieHumanFootPath.IAddress,
  phases: number[],
  scale: number,
): IAutoMovieHumanFootSurface.IPath {
  const points: AutoMovieVector3Tuple[] = humanCalibratedValue(AutoMovieEngineLoftChain.ring(
    address.chain,
    address.station,
    phases,
  )).map(
    (point: AutoMovieVector3Tuple): AutoMovieVector3Tuple => [
      point[0] * scale,
      point[1] * scale,
      point[2] * scale,
    ],
  );
  const centre: AutoMovieVector3Tuple = AutoMovieEngineLoftChain.axis(
    address.chain,
    address.station,
  ).map((value: number): number => value * scale) as AutoMovieVector3Tuple;
  const frame: ReturnType<typeof AutoMovieEngineLoftChain.frame> = AutoMovieEngineLoftChain.frame(
    address.chain,
    address.station,
  );
  const u: number[] = points.map((point: AutoMovieVector3Tuple): number =>
    AutoMovieEngineSolidVector.dot(
      AutoMovieEngineSolidVector.sub(point, centre),
      frame.u,
    ),
  );
  const v: number[] = points.map((point: AutoMovieVector3Tuple): number =>
    AutoMovieEngineSolidVector.dot(
      AutoMovieEngineSolidVector.sub(point, centre),
      frame.v,
    ),
  );
  const lengths: number[] = points.map(
    (point: AutoMovieVector3Tuple, index: number): number =>
      AutoMovieEngineSolidVector.distance(
        points[(index + 1) % points.length]!,
        point,
      ),
  );
  const total: number = lengths.reduce(
    (sum: number, length: number): number => sum + length,
    0,
  );
  if (
    total <= 0 ||
    !points.every((point: AutoMovieVector3Tuple): boolean =>
      point.every((value: number): boolean => Math.abs(value) !== Infinity),
    )
  )
    throw new Error("Foot source path is collapsed or overflowed");
  let travelled: number = 0;
  const coordinates: number[] = lengths.map((length: number): number => {
    const value: number = (2 * Math.PI * travelled) / total;
    travelled += length;
    return value;
  });
  return {
    chain: address.chain.name as IAutoMovieHumanFootSurface.Chain,
    stationMm: address.station,
    centre,
    depth: Math.max(...u) - Math.min(...u),
    breadth: Math.max(...v) - Math.min(...v),
    points,
    sourcePhases: [...phases],
    displayCoordinates: coordinates,
  };
}
