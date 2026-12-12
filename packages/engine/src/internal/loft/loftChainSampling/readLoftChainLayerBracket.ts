import type { IAutoMovieLoftChain } from "@automovie/interface";

import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import { admitLayerStation } from "./admitLayerStation";

/**
 * Find the layers bracketing a station.
 *
 * Throws outside the chain.
 */
export function readLoftChainLayerBracket(
  chain: IAutoMovieLoftChain,
  s: number,
): [number, number] {
  const layers: readonly IAutoMovieLoftChain.ILayer[] = chain.layers;
  const admitted: ReturnType<typeof admitLayerStation> = admitLayerStation(chain, s);
  if (!admitted.success) throw new Error(readGeometryFailureReason(admitted));

  // Binary search over the sorted layer stations.
  let lo: number = 0;
  let hi: number = layers.length - 1;
  while (hi - lo > 1) {
    const mid: number = (lo + hi) >> 1;
    if (layers[mid]!.y <= s) lo = mid;
    else hi = mid;
  }
  return [lo, hi];
}
