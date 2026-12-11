import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";

/** First source-axis crossing from heel toward toes. */
export function humanFootSurfaceCrossing(
  chain: IAutoMovieLoftChain,
  along: (point: AutoMovieVector3Tuple) => number,
  target: number,
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  function distance(station: number): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
    const read: ReturnType<typeof AutoMovieEngineLoftChain.placement> =
      AutoMovieEngineLoftChain.placement(chain, station);
    if (read.warnings !== undefined) warnings.push(...read.warnings);
    if (!read.success) return { ...read, warnings };
    return { success: true, value: along(read.value.axis) - target };
  }
  const first: ReturnType<typeof distance> = distance(chain.layers[0]!.y);
  if (!first.success) return first;
  let left: number = first.value;
  for (let index: number = 0; index + 1 < chain.layers.length; index++) {
    let low: number = chain.layers[index]!.y;
    let high: number = chain.layers[index + 1]!.y;
    if (left === 0) return { success: true, value: low, warnings };
    const right: ReturnType<typeof distance> = distance(high);
    if (!right.success) return right;
    if (left * right.value > 0) {
      left = right.value;
      continue;
    }
    for (let step: number = 0; step < 48; step++) {
      const middle: number = (low + high) / 2;
      const at: ReturnType<typeof distance> = distance(middle);
      if (!at.success) return at;
      if (at.value * left > 0) low = middle;
      else high = middle;
    }
    return { success: true, value: (low + high) / 2, warnings };
  }
  return {
    ...humanResultFailure(
      "Canonical foot axis does not cross its own Midfoot joint",
      `chains.${chain.name}`, target, "a midfoot crossing on the foot axis",
    ),
    warnings,
  };
}
