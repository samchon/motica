import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanLoftMesh,
  IAutoMovieResult,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanLoftMeshCreate } from "./humanLoftMeshCreate";
import { humanLoftMeshFans } from "./humanLoftMeshFans";

/**
 * Sample a chain on its declared station grid and common phase clock.
 * Fixed F1 ports retain the exact diagonal used by the original measured
 * contour capture, including the original pole fan orientation.
 */
export function humanLoftMeshSampled(
  chain: IAutoMovieLoftChain,
  stations: readonly number[],
  phases: number,
): IAutoMovieResult<IAutoMovieHumanLoftMesh.IContext, IAutoMovieGeometryError> {
  const warnings: IAutoMovieGeometryError[] = [];
  const mesh: IAutoMovieHumanLoftMesh.IContext = humanLoftMeshCreate();
  const around: number[] = Array.from(
    { length: phases },
    (_: unknown, k: number): number => (2 * Math.PI * k) / phases,
  );
  for (let row: number = 0; row < stations.length; row++) {
    const ring: ReturnType<typeof AutoMovieEngineLoftChain.ring> =
      AutoMovieEngineLoftChain.ring(chain, stations[row]!, around);
    if (ring.warnings !== undefined) warnings.push(...ring.warnings);
    if (!ring.success)
      return { success: false, value: mesh, errors: ring.errors, warnings };
    for (const p of ring.value) mesh.positions.push(...p);
    if (row === 0) continue;
    const i: number = row - 1;
    for (let k: number = 0; k < phases; ++k) {
      const a: number = i * phases + k;
      const c: number = i * phases + ((k + 1) % phases);
      mesh.indices.push(a, a + phases, c + phases, a, c + phases, c);
    }
  }
  humanLoftMeshFans(
    [chain.pole, chain.opposite],
    stations.length,
    phases,
    mesh.positions,
    mesh.indices,
  );
  return { success: true, value: mesh, warnings };
}
