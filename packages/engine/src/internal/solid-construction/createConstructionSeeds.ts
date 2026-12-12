import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieConstructionSeed,
  IAutoMovieConstructionSeedTrace,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { CONSTRUCTION_VIEWS_SCALE } from "./CONSTRUCTION_VIEWS_SCALE";
import { createConstructionSeedsAlong } from "./createConstructionSeedsAlong";
import { readConstructionSeed } from "./readConstructionSeed";

export function createConstructionSeeds(
  seed: IAutoMovieConstructionSeed,
  part: IAutoMovieSolidSurface,
  layers: readonly number[],
  host: IAutoMovieSolidSurface,
  face: number,
  tolerance: number,
  trace?: IAutoMovieConstructionSeedTrace.Sink,
): IAutoMovieResult<IAutoMovieSolidIntersection.IInput["seed"], IAutoMovieGeometryError, null> {
  seed = readConstructionSeed(seed);
  if (seed.type === "point")
    return {
      success: true,
      value: {
        phi: seed.part.phase,
        s: seed.part.station * CONSTRUCTION_VIEWS_SCALE,
        y: seed.host.station * CONSTRUCTION_VIEWS_SCALE,
        theta: seed.host.phase,
        face,
      },
    };
  if (
    seed.from < 0 ||
    seed.from > 1 ||
    seed.to < 0 ||
    seed.to > 1 ||
    seed.from === seed.to
  )
    return refuseGeometry("construction", `search shares ${seed.from} and ${seed.to} must lie in [0, 1] and differ`);
  const lines: number = seed.phases ?? 1;
  if (lines < 1)
    return refuseGeometry("construction", `search line count ${seed.phases} must be a positive integer`);
  // The lines round the part in a fixed order, the declared phase's first; the first line with an admitted meeting is the seed.
  const phases: number[] = Array.from(
    { length: lines },
    (_: unknown, k: number): number => seed.phase + (2 * Math.PI * k) / lines,
  );
  const [first, last]: readonly [number, number] = part.domain ?? [
    layers[0]!,
    layers[layers.length - 1]!,
  ];
  const a: number = first + seed.from * (last - first);
  const b: number = first + seed.to * (last - first);
  let starts: number = 0;
  let failure: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null = null;
  const warnings: IAutoMovieGeometryError[] = [];
  for (const phase of phases) {
    const found: ReturnType<typeof createConstructionSeedsAlong> = createConstructionSeedsAlong(
      a,
      b,
      phase,
      part,
      layers,
      host,
      face,
      tolerance,
      trace,
    );
    if (found.warnings !== undefined) warnings.push(...found.warnings);
    if (!found.success) {
      failure ??= found;
      continue;
    }
    if (typeof found.value !== "number")
      return { success: true, value: found.value, ...(warnings.length === 0 ? {} : { warnings }) };
    starts = found.value;
  }
  const refusal = failure ?? refuseGeometry("construction", lines === 1
        ? `no admissible meeting converged from ${starts} local starts on the part's station line at phase ${seed.phase} between stations ${a} and ${b} mm; this bounded search does not prove no crossing`
        : `no admissible meeting converged from ${starts} local starts on each of the part's ${lines} station lines at phases ${phases.map((p: number): string => p.toFixed(4)).join(", ")} between stations ${a} and ${b} mm; this bounded search does not prove no crossing`);
  return warnings.length === 0 ? refusal : { ...refusal, warnings };
}
