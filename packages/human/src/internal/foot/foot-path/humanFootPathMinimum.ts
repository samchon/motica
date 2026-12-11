import { AutoMovieEngineLoftPoint } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanFootPath,
} from "@automovie/interface";

/**
 * Sample an objective at 64 phases and refine its best bracket by 40 golden-section steps.
 * Returns the lowest score among those evaluations. An arbitrary objective
 * need not be unimodal, so neither the bracket nor the global minimum is
 * certified. The caller names a display objective; no loft point is moved.
 *
 * @evidence contracts/common.md#principled-implementation Reads the engine's loft sampler directly and returns the best actually evaluated objective value, without claiming a continuous extremum.
 * @evidence contracts/common.md#clear-and-simple-design One material-address query is shared by anatomical landmarks and retained footprint extrema.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No floor projection, fitted point or geometry cache replaces source evaluation.
 * @evidence contracts/common.md#meaningful-documentation States the sample/refinement budget and lack of a global guarantee for arbitrary objectives; this is display-only metadata.
 * @evidence contracts/performance.md#efficient-algorithms Uses 64 initial and at most 80 refinement evaluations per path, with constant retained state.
 * @evidence contracts/performance.md#reuse-equivalent-work One engine sampler serves all evaluations of the same path query.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Retains only the best point and current bracket during one synchronous query.
 */
export function humanFootPathMinimum(
  address: IAutoMovieHumanFootPath.IAddress,
  score: IAutoMovieHumanFootPath.MinimumScore,
): IAutoMovieResult<
  IAutoMovieHumanFootPath.IMinimum,
  IAutoMovieGeometryError,
  IAutoMovieHumanFootPath.IMinimum | null
> {
  const station: ReturnType<typeof AutoMovieEngineLoftPoint.sampler> =
    AutoMovieEngineLoftPoint.sampler(address.chain, address.station);
  if (!station.success) return station;
  const sample: typeof station.value = station.value;
  const warnings: IAutoMovieGeometryError[] = [...(station.warnings ?? [])];
  function at(
    phase: number,
    best: IAutoMovieHumanFootPath.IMinimum | null,
  ): ReturnType<typeof humanFootPathMinimum> {
    const read: ReturnType<typeof sample> = sample(phase);
    if (read.warnings !== undefined) warnings.push(...read.warnings);
    if (!read.success) return { ...read, warnings, value: best };
    return { success: true, value: { phase, point: read.value, score: score(read.value) } };
  }
  const pitch: number = (2 * Math.PI) / 64;
  const first: ReturnType<typeof at> = at(0, null);
  if (!first.success) return first;
  let best: IAutoMovieHumanFootPath.IMinimum = first.value;
  for (let index: number = 1; index < 64; index++) {
    const candidate: ReturnType<typeof at> = at(index * pitch, best);
    if (!candidate.success) return candidate;
    if (candidate.value.score < best.score) best = candidate.value;
  }
  let low: number = best.phase - pitch;
  let high: number = best.phase + pitch;
  for (let step: number = 0; step < 40; step++) {
    const a: ReturnType<typeof at> = at(low + ((high - low) * (3 - Math.sqrt(5))) / 2, best);
    if (!a.success) return a;
    if (a.value.score < best.score) best = a.value;
    const b: ReturnType<typeof at> = at(low + ((high - low) * (Math.sqrt(5) - 1)) / 2, best);
    if (!b.success) return b;
    if (b.value.score < best.score) best = b.value;
    if (a.value.score < b.value.score) high = b.value.phase;
    else low = a.value.phase;
  }
  return { success: true, value: best, warnings };
}
