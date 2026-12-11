import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
  IAutoMovieHumanLoftMesh,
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
): IAutoMovieHumanLoftMesh.IContext {
  const mesh: IAutoMovieHumanLoftMesh.IContext = humanLoftMeshCreate();
  const around: number[] = Array.from(
    { length: phases },
    (_: unknown, k: number): number => (2 * Math.PI * k) / phases,
  );
  for (const station of stations)
    for (const p of humanCalibratedValue(AutoMovieEngineLoftChain.ring(chain, station, around)))
      mesh.positions.push(p[0]!, p[1]!, p[2]!);
  for (let i: number = 0; i + 1 < stations.length; ++i)
    for (let k: number = 0; k < phases; ++k) {
      const a: number = i * phases + k;
      const c: number = i * phases + ((k + 1) % phases);
      mesh.indices.push(a, a + phases, c + phases, a, c + phases, c);
    }
  humanLoftMeshFans(
    [chain.pole, chain.opposite],
    stations.length,
    phases,
    mesh.positions,
    mesh.indices,
  );
  return mesh;
}
