import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanChainRings,
} from "@automovie/interface";

import { HUMAN_BINDING_INPUTS_PHASES } from "./HUMAN_BINDING_INPUTS_PHASES";

/**
 * Sample the skin of a body's chains as rings.
 *
 * @param calibration The body.
 * @param names Chains to sample by name, or null for every chain.
 * @returns One record per chain, in the calibration's order.
 */
export function humanBindingInputsRings(
  calibration: IAutoMovieHumanBodyCalibration,
  names: RegExp | null,
): IAutoMovieResult<IAutoMovieHumanChainRings[], IAutoMovieGeometryError, null> {
  const phases: number[] = Array.from(
    { length: HUMAN_BINDING_INPUTS_PHASES },
    (_: unknown, i: number): number => (2 * Math.PI * i) / HUMAN_BINDING_INPUTS_PHASES,
  );
  const rings: IAutoMovieHumanChainRings[] = [];
  const warnings: IAutoMovieGeometryError[] = [];
  for (const chain of calibration.chains) {
    if (names !== null && !names.test(chain.name)) continue;
    const stations: number[] = [];
    const points: number[] = [];
    for (const layer of chain.layers) {
      const ring: ReturnType<typeof AutoMovieEngineLoftChain.ring> =
        AutoMovieEngineLoftChain.ring(chain, layer.y, phases);
      if (ring.warnings !== undefined) warnings.push(...ring.warnings);
      if (!ring.success) return { ...ring, warnings };
      stations.push(layer.y);
      for (const p of ring.value) points.push(p[0], p[1], p[2]);
    }
    rings.push({ chain: chain.name, phases: HUMAN_BINDING_INPUTS_PHASES, stations, points });
  }
  return { success: true, value: rings, warnings };
}
