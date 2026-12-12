import type { AutoMovieVector3Tuple, IAutoMovieHumanSurfaceContext, IAutoMovieLoftChain } from "@automovie/interface";

import { humanLoftMeshVertices } from "../../loft-sampling/loft-mesh/humanLoftMeshVertices";

/** Append an admitted ring and its matching chain coordinates together. */
export function humanBodySurfaceWriteRing(
  context: IAutoMovieHumanSurfaceContext,
  target: IAutoMovieLoftChain,
  station: number,
  phases: readonly number[],
  points: AutoMovieVector3Tuple[],
): number[] {
  const chain: number = context.indices.get(target.name)!;
  for (const t of phases) context.coordinates.push(chain, station, t);
  return humanLoftMeshVertices(context.mesh, points);
}
