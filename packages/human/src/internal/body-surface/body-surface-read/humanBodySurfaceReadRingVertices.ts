import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanBodySurfaceWriteRing } from "./humanBodySurfaceWriteRing";

/**
 * Create ring vertices and record their loft coordinates.
 *
 * @returns The new vertex indices in phase order, or a refusal before either buffer grows.
 */
export function humanBodySurfaceReadRingVertices(
  context: IAutoMovieHumanSurfaceContext,
  target: IAutoMovieLoftChain,
  station: number,
  phases: readonly number[],
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  const ring: ReturnType<typeof AutoMovieEngineLoftChain.ring> =
    AutoMovieEngineLoftChain.ring(target, station, phases);
  if (!ring.success) return ring;
  return { ...ring, value: humanBodySurfaceWriteRing(context, target, station, phases, ring.value) };
}
