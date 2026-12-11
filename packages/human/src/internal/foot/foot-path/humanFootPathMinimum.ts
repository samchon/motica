import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import { AutoMovieEngineLoftPoint } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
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
): IAutoMovieHumanFootPath.IMinimum {
  const sample: (phase: number) => AutoMovieVector3Tuple = humanCalibratedSection(AutoMovieEngineLoftPoint.sampler(
    address.chain,
    address.station,
  ));
  function at(phase: number): IAutoMovieHumanFootPath.IMinimum {
    const point: AutoMovieVector3Tuple = sample(phase);
    return { phase, point, score: score(point) };
  }
  const pitch: number = (2 * Math.PI) / 64;
  let best: IAutoMovieHumanFootPath.IMinimum = at(0);
  for (let index: number = 1; index < 64; index++) {
    const candidate: IAutoMovieHumanFootPath.IMinimum = at(index * pitch);
    if (candidate.score < best.score) best = candidate;
  }
  let low: number = best.phase - pitch;
  let high: number = best.phase + pitch;
  for (let step: number = 0; step < 40; step++) {
    const a: IAutoMovieHumanFootPath.IMinimum = at(
      low + ((high - low) * (3 - Math.sqrt(5))) / 2,
    );
    const b: IAutoMovieHumanFootPath.IMinimum = at(
      low + ((high - low) * (Math.sqrt(5) - 1)) / 2,
    );
    if (a.score < best.score) best = a;
    if (b.score < best.score) best = b;
    if (a.score < b.score) high = b.phase;
    else low = a.phase;
  }
  return best;
}
