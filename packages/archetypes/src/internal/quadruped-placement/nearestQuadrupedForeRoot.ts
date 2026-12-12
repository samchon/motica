import { AutoMovieEngineMath } from "@automovie/engine";

import type { IQuadrupedRootRangeRange } from "../quadruped-anatomy/IQuadrupedRootRangeRange";
import type { IQuadrupedForeRootFit } from "./IQuadrupedForeRootFit";

/**
 * Find the closest forelimb height on either side of a refused root.
 *
 * The given cuts include every change in sagittal joint feasibility. A
 * midpoint therefore witnesses the open interval between two cuts. Check
 * the cuts themselves too, since a sole can be on an admitted tangency.
 */
export function nearestQuadrupedForeRoot<Fit>(
  preferred: number,
  range: IQuadrupedRootRangeRange,
  boundaries: readonly number[],
  roundoff: number,
  fit: (height: number) => Fit | undefined,
): IQuadrupedForeRootFit<Fit> | undefined {
  const cuts: readonly number[] = [...new Set([
    range.minimum,
    range.maximum,
    ...boundaries.filter((height: number): boolean => height >= range.minimum && height <= range.maximum),
  ])];
  const below: IQuadrupedForeRootFit<Fit> | undefined = search(-1);
  const above: IQuadrupedForeRootFit<Fit> | undefined = search(1);
  if (below === undefined) return above;
  if (above === undefined || preferred - below.height <= above.height - preferred) return below;
  return above;

  /** Read the intervals in order of distance from the preferred root. */
  function search(direction: -1 | 1): IQuadrupedForeRootFit<Fit> | undefined {
    let near: number = preferred;
    const ordered: number[] = cuts
      .filter((height: number): boolean => (height - preferred) * direction > 0)
      .sort((a: number, b: number): number => direction * (a - b));
    for (const far of ordered) {
      const middle: number = near + (far - near) / 2;
      const inside: Fit | undefined = fit(middle);
      if (inside !== undefined && middle !== near) {
        let selected: IQuadrupedForeRootFit<Fit> = { height: middle, fit: inside };
        AutoMovieEngineMath.bracketedBisection(
          (height: number): boolean => {
            const fitted: Fit | undefined = fit(height);
            if (fitted === undefined) return false;
            selected = { height, fit: fitted };
            return true;
          },
          middle,
          near,
          roundoff,
        );
        return selected;
      }
      const boundary: Fit | undefined = fit(far);
      if (boundary !== undefined) return { height: far, fit: boundary };
      near = far;
    }
    return undefined;
  }
}
