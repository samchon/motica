import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanLoftMeshVertices } from "../../loft-sampling/loft-mesh/humanLoftMeshVertices";

/**
 * Create ring vertices and record their loft coordinates.
 *
 * @returns The new vertex indices, in phase order.
 */
export function humanBodySurfaceReadRingVertices(
  context: IAutoMovieHumanSurfaceContext,
  target: IAutoMovieLoftChain,
  station: number,
  phases: readonly number[],
): number[] {
  const chain: number = context.indices.get(target.name)!;
  for (const t of phases) context.coordinates.push(chain, station, t);
  return humanLoftMeshVertices(
    context.mesh,
    humanCalibratedValue(AutoMovieEngineLoftChain.ring(target, station, phases)),
  );
}
